<?php

namespace Tests\Feature\Compras;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Acceso\ConUsuarios;
use Tests\TestCase;

class ProveedoresTest extends TestCase
{
    use ConUsuarios, RefreshDatabase;

    // RUC ficticios con dígito verificador correcto.
    private const ANDINA = [
        'ruc' => '20000001016', 'razon_social' => 'Distribuidora Automotriz Andina S.A.C.', 'nombre_comercial' => 'Andina Repuestos',
        'direccion' => 'Av. de Ejemplo 101', 'contacto' => 'Persona Ficticia', 'telefono' => '+51 900 000 101',
        'correo' => 'ventas@andina-ejemplo.invalid', 'dias_credito' => 30, 'dias_entrega' => 2,
    ];

    private function como(string $rol): static
    {
        return $this->con($this->token($this->usuario($rol)));
    }

    private function crear(array $datos = []): array
    {
        return $this->como('almacenero')->postJson('/api/proveedores', [...self::ANDINA, ...$datos])->assertCreated()->json('proveedor');
    }

    private function buscar(string $consulta): array
    {
        return array_column($this->como('admin')->getJson("/api/proveedores?{$consulta}")->assertOk()->json('proveedores'), 'ruc');
    }

    public function test_da_de_alta_un_proveedor_y_lo_muestra(): void
    {
        $creado = $this->crear();

        $this->assertEquals(['id' => $creado['id'], ...self::ANDINA, 'activo' => true], $creado);
        $this->como('admin')->getJson("/api/proveedores/{$creado['id']}")->assertOk()->assertExactJson(['proveedor' => $creado]);
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'proveedor.creado')->count());
    }

    public function test_solo_el_ruc_y_la_razon_social_son_obligatorios(): void
    {
        $minimo = ['ruc' => ' 20000002021 ', 'razon_social' => 'Solo lo Básico E.I.R.L.', 'contacto' => '', 'correo' => ''];

        $creado = $this->como('admin')->postJson('/api/proveedores', $minimo)->assertCreated()->json('proveedor');

        $this->assertSame('20000002021', $creado['ruc']);
        $this->assertSame([null, null, null], [$creado['contacto'], $creado['correo'], $creado['dias_credito']]);
        $this->como('admin')->postJson('/api/proveedores', [])->assertStatus(422)->assertJsonValidationErrors(['ruc', 'razon_social']);
    }

    public function test_rechaza_un_ruc_mal_escrito_o_repetido(): void
    {
        $this->crear();
        $intentar = fn (string $ruc) => $this->como('admin')
            ->postJson('/api/proveedores', ['ruc' => $ruc, 'razon_social' => 'Otra S.A.'])->assertStatus(422);

        $intentar('2000000101')->assertJsonPath('errors.ruc.0', 'El RUC tiene 11 dígitos.');
        $intentar('20000001017')->assertJsonPath('errors.ruc.0', 'Ese RUC no es válido: revisa los dígitos.');
        $intentar(self::ANDINA['ruc'])->assertJsonPath('errors.ruc.0', 'Ese RUC ya existe.');
    }

    public function test_valida_lo_demas_en_espanol(): void
    {
        $this->como('admin')->postJson('/api/proveedores', [...self::ANDINA, 'correo' => 'sin-arroba', 'dias_credito' => -1])
            ->assertStatus(422)
            ->assertJsonPath('errors.correo.0', 'El campo correo no es un correo válido.')
            ->assertJsonPath('errors.dias_credito.0', 'El campo días de crédito debe estar entre 0 y 365.');
    }

    public function test_edita_solo_lo_enviado_y_da_de_baja(): void
    {
        $id = $this->crear()['id'];

        $editado = $this->como('almacenero')->patchJson("/api/proveedores/{$id}", ['telefono' => '900 000 999', 'activo' => false])
            ->assertOk()->json('proveedor');

        $this->assertSame(['900 000 999', false, 'Andina Repuestos'], [$editado['telefono'], $editado['activo'], $editado['nombre_comercial']]);
        // La bitácora no se puede borrar: guarda qué cambió, no los datos de contacto.
        $datos = DB::table('auditoria')->where('accion', 'proveedor.actualizado')->value('datos');
        $this->assertEqualsCanonicalizing(['telefono', 'activo'], json_decode($datos, true)['campos']);
        $this->como('admin')->patchJson("/api/proveedores/{$id}", ['ruc' => self::ANDINA['ruc']])->assertOk();
        $this->como('admin')->patchJson("/api/proveedores/{$id}", ['razon_social' => ''])->assertStatus(422);
    }

    public function test_busca_por_ruc_o_nombre_y_oculta_los_de_baja(): void
    {
        $this->crear();
        $id = $this->crear(['ruc' => '20000002021', 'razon_social' => 'Importaciones Peña S.A.', 'nombre_comercial' => null])['id'];
        $this->crear(['ruc' => '20000003035', 'razon_social' => 'Lubricantes del Sur S.R.L.', 'nombre_comercial' => 'Aceites Sur']);

        // Por nombre comercial o, si no hay, por razón social.
        $this->assertSame(['20000003035', '20000001016', '20000002021'], $this->buscar(''));
        $this->assertSame(['20000002021'], $this->buscar('q=2000000202'));
        $this->assertSame(['20000002021'], $this->buscar('q=pena+import'));
        $this->assertSame(['20000003035'], $this->buscar('q=ACEITES'));
        $this->assertSame([], $this->buscar('q='.urlencode('%')));

        $this->como('admin')->patchJson("/api/proveedores/{$id}", ['activo' => false])->assertOk();
        $this->assertSame([], $this->buscar('q=peña'));
        $this->assertSame(['20000002021'], $this->buscar('q=peña&inactivos=1'));
    }

    public function test_pagina_de_25_en_25(): void
    {
        foreach (range(1, 26) as $n) {
            DB::table('proveedores')->insert(['ruc' => str_pad((string) $n, 11, '0', STR_PAD_LEFT), 'razon_social' => "Proveedor {$n}"]);
        }

        $this->como('admin')->getJson('/api/proveedores?pagina=2')->assertOk()
            ->assertJsonPath('total', 26)->assertJsonPath('por_pagina', 25)->assertJsonCount(1, 'proveedores');
    }

    public function test_solo_quien_compra_entra(): void
    {
        $id = $this->crear()['id'];
        $this->con(null)->getJson('/api/proveedores')->assertUnauthorized();

        foreach (['vendedor', 'contador'] as $rol) {
            $this->como($rol)->getJson('/api/proveedores')->assertForbidden();
            $this->como($rol)->getJson("/api/proveedores/{$id}")->assertForbidden();
            $this->como($rol)->postJson('/api/proveedores', self::ANDINA)->assertForbidden();
            $this->como($rol)->patchJson("/api/proveedores/{$id}", ['activo' => false])->assertForbidden();
        }
    }
}
