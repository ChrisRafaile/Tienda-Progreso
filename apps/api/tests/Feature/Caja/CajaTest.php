<?php

namespace Tests\Feature\Caja;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CajaTest extends TestCase
{
    use ConCaja, RefreshDatabase;

    public function test_abre_la_caja_y_la_ven_el_admin_y_el_vendedor(): void
    {
        $this->actual()->assertExactJson(['caja' => null]);

        $id = $this->abrir('150.5');

        $this->actual('admin')->assertJsonPath('caja.id', $id)
            ->assertJsonPath('caja.monto_inicial', '150.50')
            ->assertJsonPath('caja.abierta_por', $this->persona('vendedor')->nombre)
            ->assertJsonPath('caja.cerrada_en', null);
        $this->assertDatabaseHas('auditoria', ['accion' => 'caja.abierta', 'entidad_id' => $id]);
    }

    public function test_solo_puede_haber_una_caja_abierta(): void
    {
        $this->abrir();

        $this->envio('/api/cajas', ['monto_inicial' => '20'], rol: 'admin')
            ->assertStatus(422)->assertJsonPath('message', 'Ya hay una caja abierta.');

        $this->assertDatabaseCount('sesiones_caja', 1);
    }

    public function test_anota_ingresos_y_egresos_con_su_motivo(): void
    {
        $caja = $this->abrir();

        $this->mover($caja, 'ingreso', '50', 'Sencillo del banco')->assertCreated();
        $this->mover($caja, 'egreso', '12.30', 'Pasaje del motorizado')->assertCreated();

        $lista = $this->como('admin')->getJson("/api/cajas/{$caja}/movimientos")->assertOk()->assertJsonPath('total', 2);
        $this->assertSame(
            ['egreso', '12.30', 'Pasaje del motorizado', $this->persona('vendedor')->nombre],
            array_values(collect($lista->json('movimientos.0'))->only(['tipo', 'monto', 'motivo', 'usuario'])->all()),
        );
        $this->actual()->assertJsonPath('caja.ingresos', '50.00')->assertJsonPath('caja.egresos', '12.30');
    }

    public function test_rechaza_un_movimiento_mal_escrito(): void
    {
        $caja = $this->abrir();

        $this->mover($caja, 'retiro', '10')->assertStatus(422)->assertJsonValidationErrorFor('tipo');
        $this->mover($caja, 'egreso', '0')->assertStatus(422)->assertJsonValidationErrorFor('monto');
        $this->mover($caja, 'egreso', '1.005')->assertStatus(422)->assertJsonValidationErrorFor('monto');
        $this->mover($caja, 'egreso', '10', 'abc')->assertStatus(422)->assertJsonValidationErrorFor('motivo');

        $this->assertDatabaseCount('movimientos_caja', 0);
    }

    public function test_abierta_no_dice_cuanto_efectivo_debe_haber(): void
    {
        $caja = $this->abrir();
        $this->venta($caja, ['efectivo' => '73.40', 'yape' => '20', 'tarjeta' => '35.50']);

        $respuesta = $this->actual();

        $respuesta->assertJsonPath('caja.ventas_efectivo', null)
            ->assertJsonPath('caja.monto_esperado', null)
            ->assertJsonPath('caja.diferencia', null)
            ->assertJsonPath('caja.otros_medios', ['yape' => '20.00', 'plin' => '0.00', 'tarjeta' => '35.50', 'deposito' => '0.00']);
        $this->assertStringNotContainsString('73.4', $respuesta->getContent());
        $this->assertStringNotContainsString('173.4', $respuesta->getContent());
    }

    public function test_al_cerrar_compara_lo_contado_con_lo_que_debia_haber(): void
    {
        $anterior = $this->abrir();
        $this->venta($anterior, ['efectivo' => '999']);
        $this->cerrar($anterior, '1099')->assertOk();

        $caja = $this->abrir('100');
        $this->venta($caja, ['efectivo' => '80', 'yape' => '40']);
        $this->venta($caja, ['efectivo' => '15.50']);
        $this->venta($caja, ['efectivo' => '500'], 'anulada');
        $this->mover($caja, 'ingreso', '20')->assertCreated();
        $this->mover($caja, 'egreso', '30')->assertCreated();

        // 100 + 80 + 15.50 + 20 - 30 = 185.50
        $this->cerrar($caja, '180')->assertOk()
            ->assertJsonPath('caja.ventas_efectivo', '95.50')
            ->assertJsonPath('caja.monto_esperado', '185.50')
            ->assertJsonPath('caja.monto_contado', '180.00')
            ->assertJsonPath('caja.diferencia', '-5.50')
            ->assertJsonPath('caja.cerrada_por', $this->persona('vendedor')->nombre);

        $this->actual()->assertExactJson(['caja' => null]);
        $this->assertDatabaseHas('auditoria', ['accion' => 'caja.cerrada', 'entidad_id' => $caja]);
    }

    public function test_en_una_caja_cerrada_no_entra_nada_ni_se_cierra_otra_vez(): void
    {
        $caja = $this->abrir();
        $this->cerrar($caja, '100')->assertOk();

        $this->mover($caja, 'ingreso', '10')->assertStatus(422)->assertJsonPath('message', 'Esa caja ya está cerrada.');
        $this->cerrar($caja, '500')->assertStatus(422)->assertJsonPath('message', 'Esa caja ya está cerrada.');

        $this->assertDatabaseHas('sesiones_caja', ['id' => $caja, 'monto_contado' => '100.00']);
    }

    public function test_un_envio_repetido_no_abre_anota_ni_cierra_dos_veces(): void
    {
        $abrir = fn () => $this->envio('/api/cajas', ['monto_inicial' => '100'], 'apertura-repetida')->assertCreated();
        $caja = $abrir()->json('caja.id');
        $this->assertSame($caja, $abrir()->json('caja.id'));

        $mover = fn () => $this->envio(
            "/api/cajas/{$caja}/movimientos", ['tipo' => 'egreso', 'monto' => '5', 'motivo' => 'Bolsas'], 'movimiento-repetido',
        )->assertCreated();
        $mover();
        $mover();
        $this->assertDatabaseCount('movimientos_caja', 1);

        $cerrar = fn () => $this->envio("/api/cajas/{$caja}/cierre", ['monto_contado' => '95'], 'cierre-repetido')->assertOk();
        $cerrar();
        $cerrar()->assertJsonPath('caja.diferencia', '0.00')->assertHeader('Idempotency-Replayed', 'true');
        $this->assertDatabaseCount('sesiones_caja', 1);
    }

    public function test_sin_clave_de_envio_no_escribe(): void
    {
        $this->como('vendedor')->postJson('/api/cajas', ['monto_inicial' => '100'])->assertStatus(400);

        $this->assertDatabaseCount('sesiones_caja', 0);
    }

    public function test_el_historial_se_filtra_por_el_dia_de_lima_en_que_se_abrio(): void
    {
        $vieja = $this->abrir('10');
        $this->cerrar($vieja, '12')->assertOk();
        $nueva = $this->abrir('20');
        // 04:30 UTC del 10 es todavía el 9 en Lima.
        DB::table('sesiones_caja')->where('id', $vieja)->update(['abierta_en' => '2026-03-10T04:30:00Z']);
        DB::table('sesiones_caja')->where('id', $nueva)->update(['abierta_en' => '2026-03-10T15:00:00Z']);
        $ids = fn (string $consulta) => array_column($this->como('admin')->getJson("/api/cajas?{$consulta}")->assertOk()->json('cajas'), 'id');

        $this->assertSame([$nueva, $vieja], $ids(''));
        $this->assertSame([$vieja], $ids('hasta=2026-03-09'));
        $this->assertSame([$nueva], $ids('desde=2026-03-10'));
        $this->como('admin')->getJson('/api/cajas?desde=ayer')->assertStatus(422);

        $this->como('vendedor')->getJson('/api/cajas')->assertOk()
            ->assertJsonPath('cajas.1.diferencia', '2.00')
            ->assertJsonPath('cajas.0.monto_esperado', null);
        $this->como('admin')->getJson("/api/cajas/{$vieja}")->assertOk()->assertJsonPath('caja.monto_esperado', '10.00');
    }

    public function test_la_caja_es_del_admin_y_del_vendedor(): void
    {
        $caja = $this->abrir(rol: 'admin');

        foreach (['almacenero', 'contador'] as $rol) {
            $this->como($rol)->getJson('/api/cajas/actual')->assertForbidden();
            $this->como($rol)->getJson('/api/cajas')->assertForbidden();
            $this->envio("/api/cajas/{$caja}/cierre", ['monto_contado' => '0'], rol: $rol)->assertForbidden();
        }
        $this->con(null)->getJson('/api/cajas/actual')->assertUnauthorized();
    }
}
