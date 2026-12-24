<?php

namespace Tests\Feature\Inventario;

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\Feature\Compras\ConCompras;
use Tests\TestCase;

class ConteoInicialTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    private function contar(int $repuesto, array $datos, string $rol = 'admin', ?string $clave = null): TestResponse
    {
        // La clave vale por persona: el admin es siempre el mismo.
        $sesion = $rol === 'admin'
            ? $this->admin($clave ?? $this->clave())
            : $this->como($rol)->withHeader('Idempotency-Key', $clave ?? $this->clave());

        return $sesion->postJson("/api/repuestos/{$repuesto}/conteo", $datos);
    }

    private function movimientos(int $repuesto): array
    {
        return DB::table('movimientos_stock')->where('repuesto_id', $repuesto)->where('tipo', 'saldo_inicial')
            ->pluck('cantidad')->all();
    }

    public function test_el_conteo_fija_el_stock_y_queda_registrado(): void
    {
        $repuesto = $this->crear()['id'];

        $respuesta = $this->contar($repuesto, ['cantidad' => 12])->assertCreated()
            ->assertJsonPath('stock_actual', '12.000')->assertJsonPath('conteo.cantidad', '12.000');
        $this->assertStringStartsWith('Persona', $respuesta->json('conteo.usuario'));

        $this->assertSame('12.000', $this->stock($repuesto));
        $this->assertSame(['12.000'], $this->movimientos($repuesto));
        $this->assertDatabaseHas('auditoria', ['accion' => 'conteo.registrado', 'entidad_id' => $repuesto]);
    }

    public function test_solo_entra_la_diferencia_y_lo_que_espera_factura_sigue_pendiente(): void
    {
        $repuesto = $this->crear()['id'];
        $this->ingresar($repuesto)->assertCreated();

        $this->como('admin')->getJson("/api/repuestos/{$repuesto}/conteo")->assertOk()
            ->assertJsonPath('sin_factura', '5.000')->assertJsonPath('conteo', null);
        $this->contar($repuesto, ['cantidad' => 12])->assertCreated();

        $this->assertSame(['7.000'], $this->movimientos($repuesto));
        $this->assertSame('12.000', $this->stock($repuesto));
        $this->como('admin')->getJson('/api/ingresos-rapidos')->assertJsonPath('total', 1);
    }

    public function test_si_hay_menos_de_lo_que_decia_el_sistema_descuenta(): void
    {
        $repuesto = $this->crear()['id'];
        $this->ingresar($repuesto)->assertCreated();

        $this->contar($repuesto, ['cantidad' => '2.5'])->assertCreated();

        $this->assertSame(['-2.500'], $this->movimientos($repuesto));
        $this->assertSame('2.500', $this->stock($repuesto));
    }

    public function test_contar_cero_marca_el_repuesto_sin_mover_el_kardex(): void
    {
        $repuesto = $this->crear()['id'];

        $this->contar($repuesto, ['cantidad' => 0])->assertCreated()->assertJsonPath('conteo.cantidad', '0.000');

        $this->assertSame([], $this->movimientos($repuesto));
        $this->como('admin')->getJson('/api/conteo')->assertJsonPath('contados', 1)->assertJsonPath('pendientes', []);
    }

    public function test_cada_repuesto_se_cuenta_una_sola_vez(): void
    {
        $repuesto = $this->crear()['id'];
        $this->contar($repuesto, ['cantidad' => 12], clave: 'conteo-000001')->assertCreated();

        // El mismo envío repetido responde igual; otro envío ya no puede.
        $this->contar($repuesto, ['cantidad' => 12], clave: 'conteo-000001')->assertCreated();
        $this->contar($repuesto, ['cantidad' => 3])->assertStatus(422)
            ->assertJsonPath('message', 'Este repuesto ya se contó: corregirlo es un ajuste de stock.');

        $this->assertSame(['12.000'], $this->movimientos($repuesto));
        $this->assertDatabaseCount('conteos_iniciales', 1);
    }

    public function test_exige_la_clave_de_envio(): void
    {
        $repuesto = $this->crear()['id'];

        $this->como('admin')->postJson("/api/repuestos/{$repuesto}/conteo", ['cantidad' => 1])->assertStatus(400);

        $this->assertDatabaseCount('conteos_iniciales', 0);
    }

    public function test_cuentan_admin_y_almacenero(): void
    {
        $repuesto = $this->crear()['id'];

        foreach (['vendedor', 'contador'] as $rol) {
            $this->contar($repuesto, ['cantidad' => 1], $rol)->assertForbidden();
            $this->como($rol)->getJson('/api/conteo')->assertForbidden();
            $this->como($rol)->getJson("/api/repuestos/{$repuesto}/conteo")->assertForbidden();
        }
        $this->contar($repuesto, ['cantidad' => 1], 'almacenero')->assertCreated();
    }

    public function test_solo_el_admin_anota_el_costo_y_la_compra_siguiente_lo_promedia(): void
    {
        $repuesto = $this->crear()['id'];

        $this->contar($repuesto, ['cantidad' => 10, 'costo_unitario' => 10], 'almacenero')
            ->assertStatus(422)->assertJsonValidationErrors(['costo_unitario']);
        $this->como('almacenero')->getJson("/api/repuestos/{$repuesto}/conteo")->assertJsonPath('pide_costo', false);
        $this->como('admin')->getJson("/api/repuestos/{$repuesto}/conteo")->assertJsonPath('pide_costo', true);
        $this->contar($repuesto, ['cantidad' => 10, 'costo_unitario' => 10])->assertCreated();
        $this->assertSame('10.0000', $this->promedio($repuesto));

        $this->registrar($this->borrador([$this->linea($repuesto, 10, 20)]))->assertOk();

        $this->assertSame('15.0000', $this->promedio($repuesto));
    }

    public function test_no_pisa_el_costo_que_ya_dejo_una_compra(): void
    {
        $repuesto = $this->crear()['id'];
        $this->registrar($this->borrador([$this->linea($repuesto, 2, 8)]))->assertOk();

        $this->como('admin')->getJson("/api/repuestos/{$repuesto}/conteo")->assertJsonPath('pide_costo', false);
        $this->contar($repuesto, ['cantidad' => 2, 'costo_unitario' => 5])->assertStatus(422);

        $this->assertSame('8.0000', $this->promedio($repuesto));
        $this->assertDatabaseCount('conteos_iniciales', 0);
    }

    public function test_no_cuenta_un_repuesto_de_baja_ni_cantidades_imposibles(): void
    {
        $repuesto = $this->crear()['id'];

        foreach ([-1, 100000, '1.0001', 'doce', null] as $cantidad) {
            $this->contar($repuesto, ['cantidad' => $cantidad])->assertStatus(422)->assertJsonValidationErrors(['cantidad']);
        }
        $this->como('admin')->patchJson("/api/repuestos/{$repuesto}", ['activo' => false])->assertOk();
        $this->contar($repuesto, ['cantidad' => 1])->assertStatus(422);

        $this->assertDatabaseCount('conteos_iniciales', 0);
    }

    public function test_el_avance_lista_lo_que_falta_por_anaquel(): void
    {
        $sinAnaquel = $this->crear()['id'];
        $b = $this->crear(['ubicacion' => 'B-01'])['id'];
        $a = $this->crear(['ubicacion' => 'A-02'])['id'];
        $contado = $this->crear(['ubicacion' => 'A-01'])['id'];
        $baja = $this->crear()['id'];
        $this->como('admin')->patchJson("/api/repuestos/{$baja}", ['activo' => false])->assertOk();
        $this->contar($contado, ['cantidad' => 1])->assertCreated();

        $avance = $this->como('almacenero')->getJson('/api/conteo')->assertOk()
            ->assertJsonPath('total', 4)->assertJsonPath('contados', 1)->json('pendientes');

        $this->assertSame([$a, $b, $sinAnaquel], array_column($avance, 'id'));
    }

    public function test_lo_contado_no_se_edita(): void
    {
        $repuesto = $this->crear()['id'];
        $this->contar($repuesto, ['cantidad' => 1])->assertCreated();

        $this->expectException(QueryException::class);
        DB::table('conteos_iniciales')->update(['cantidad' => 9]);
    }
}
