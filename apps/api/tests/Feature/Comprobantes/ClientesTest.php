<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Acceso\ConUsuarios;
use Tests\TestCase;

class ClientesTest extends TestCase
{
    use ConUsuarios, RefreshDatabase;

    // Documentos ficticios; el RUC lleva el dígito verificador correcto.
    private const ANA = ['tipo_documento' => '1', 'numero_documento' => '00000001', 'nombre' => 'Ana Ejemplo Ñahui', 'direccion' => null];

    private const TALLER = ['tipo_documento' => '6', 'numero_documento' => '20000001016', 'nombre' => 'Transportes de Ejemplo S.A.C.', 'direccion' => 'Av. de Ejemplo 101'];

    private function como(string $rol): static
    {
        return $this->con($this->token($this->usuario($rol)));
    }

    private function crear(array $datos = self::ANA): array
    {
        return $this->como('vendedor')->postJson('/api/clientes', $datos)->assertCreated()->json('cliente');
    }

    private function nombres(string $consulta = ''): array
    {
        return array_column($this->como('admin')->getJson("/api/clientes?{$consulta}")->assertOk()->json('clientes'), 'nombre');
    }

    public function test_registra_un_cliente_y_lo_muestra(): void
    {
        $creado = $this->crear();

        $this->assertEquals(['id' => $creado['id'], ...self::ANA], $creado);
        $this->como('admin')->getJson("/api/clientes/{$creado['id']}")->assertOk()->assertExactJson(['cliente' => $creado]);
        // La bitácora no se puede borrar: no guarda documentos ni nombres.
        $this->assertSame('{}', DB::table('auditoria')->where('accion', 'cliente.creado')->value('datos'));
    }

    public function test_valida_el_documento_segun_su_tipo(): void
    {
        // Tipo, número y el campo que debe quedar marcado. El segundo RUC tiene el dígito
        // correcto pero un prefijo que SUNAT no usa; el '0' (sin documento) no se registra.
        $malos = [
            ['1', '1234567', 'numero_documento'], ['1', '123456789', 'numero_documento'],
            ['1', '1234567a', 'numero_documento'], ['1', '00000000', 'numero_documento'],
            ['6', '20000001017', 'numero_documento'], ['6', '30000000007', 'numero_documento'],
            ['4', 'ABC-123', 'numero_documento'], ['7', '1234567890123', 'numero_documento'],
            ['0', '00000001', 'tipo_documento'],
        ];
        foreach ($malos as [$tipo, $numero, $campo]) {
            $this->como('admin')
                ->postJson('/api/clientes', [...self::ANA, 'tipo_documento' => $tipo, 'numero_documento' => $numero])
                ->assertStatus(422)->assertJsonValidationErrors($campo);
        }
        $this->como('admin')->postJson('/api/clientes', [])->assertStatus(422)
            ->assertJsonValidationErrors(['tipo_documento', 'numero_documento', 'nombre']);
    }

    public function test_acepta_carne_de_extranjeria_y_pasaporte_en_mayusculas(): void
    {
        $carne = $this->crear([...self::ANA, 'tipo_documento' => '4', 'numero_documento' => ' x1234567 ']);
        $pasaporte = $this->crear([...self::ANA, 'tipo_documento' => '7', 'numero_documento' => 'ab998877']);

        $this->assertSame(['X1234567', 'AB998877'], [$carne['numero_documento'], $pasaporte['numero_documento']]);
    }

    public function test_no_repite_un_documento_y_al_editar_no_choca_consigo_mismo(): void
    {
        $ana = $this->crear();
        $this->crear([...self::ANA, 'tipo_documento' => '4', 'numero_documento' => 'X1234']);

        $this->como('admin')->postJson('/api/clientes', [...self::ANA, 'nombre' => 'Otra'])->assertStatus(422)->assertJsonValidationErrors('numero_documento');
        $this->como('admin')->postJson('/api/clientes', [...self::ANA, 'tipo_documento' => '4', 'numero_documento' => 'x1234'])->assertStatus(422);
        // El mismo número con otro tipo de documento es otra persona.
        $this->crear([...self::ANA, 'tipo_documento' => '7']);

        $nuevo = [...self::ANA, 'nombre' => 'Ana María Ejemplo', 'direccion' => 'Jr. de Ejemplo 5'];
        $this->como('vendedor')->putJson("/api/clientes/{$ana['id']}", $nuevo)->assertOk()->assertJsonPath('cliente.nombre', 'Ana María Ejemplo');
        $this->assertSame(
            ['campos' => ['nombre', 'direccion']],
            json_decode(DB::table('auditoria')->where('accion', 'cliente.actualizado')->value('datos'), true),
        );
    }

    public function test_busca_por_documento_o_nombre_y_pagina(): void
    {
        $this->crear(self::TALLER);
        $this->crear();

        $this->assertSame(['Ana Ejemplo Ñahui', 'Transportes de Ejemplo S.A.C.'], $this->nombres());
        $this->assertSame(['Transportes de Ejemplo S.A.C.'], $this->nombres('q=200000'));
        $this->assertSame(['Ana Ejemplo Ñahui'], $this->nombres('q=nahui+ANA'));
        $this->assertSame([], $this->nombres('q=000001016'));
        $this->assertSame(['Transportes de Ejemplo S.A.C.'], $this->nombres('per_page=1&page=2'));
    }

    public function test_el_vendedor_registra_el_contador_solo_lista_y_el_almacenero_no_entra(): void
    {
        $id = $this->crear()['id'];

        $this->como('contador')->getJson('/api/clientes')->assertOk();
        $this->como('contador')->getJson("/api/clientes/{$id}")->assertForbidden();
        $this->como('contador')->postJson('/api/clientes', self::TALLER)->assertForbidden();
        $this->como('contador')->putJson("/api/clientes/{$id}", self::ANA)->assertForbidden();
        $this->como('almacenero')->getJson('/api/clientes')->assertForbidden();
        $this->como('almacenero')->postJson('/api/clientes', self::TALLER)->assertForbidden();
    }
}
