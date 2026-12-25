<?php

namespace Tests\Feature\Ventas;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AnulacionVentaTest extends TestCase
{
    use ConVentas, RefreshDatabase;

    private int $caja;

    private int $repuesto;

    private int $venta;

    protected function setUp(): void
    {
        parent::setUp();
        $this->caja = $this->abrir();
        $this->repuesto = $this->repuesto('10', '8', '6');
        $this->venta = $this->vender([$this->item($this->repuesto, 3, '10')], [$this->pago('efectivo', '30')])
            ->assertCreated()->json('venta.id');
    }

    public function test_anular_devuelve_el_stock_y_saca_la_venta_del_arqueo(): void
    {
        $this->anular($this->venta)->assertOk()->assertJsonPath('venta.estado', 'anulada')
            ->assertJsonPath('venta.anulada_motivo', 'Se cobró dos veces');

        $this->assertSame('8.000', $this->stock($this->repuesto));
        $this->assertSame('6.0000', $this->promedio($this->repuesto));
        $this->assertDatabaseHas('movimientos_stock', [
            'repuesto_id' => $this->repuesto, 'tipo' => 'anulacion_venta', 'cantidad' => 3, 'motivo' => 'Se cobró dos veces',
        ]);
        $this->assertDatabaseHas('auditoria', ['accion' => 'venta.anulada', 'entidad_id' => $this->venta]);
        $this->cerrar($this->caja, '100')->assertOk()->assertJsonPath('caja.monto_esperado', '100.00');
    }

    public function test_lo_devuelto_vuelve_al_promedio_con_su_costo(): void
    {
        // Entre la venta y la anulación llegó mercadería más cara: 5 a 6 y 5 a 10 hacen 8.
        DB::table('movimientos_stock')->insert([
            'repuesto_id' => $this->repuesto, 'tipo' => 'saldo_inicial', 'cantidad' => 5, 'usuario_id' => $this->persona('admin')->id,
        ]);
        DB::table('repuestos')->where('id', $this->repuesto)->update(['costo_promedio' => 8]);

        $this->anular($this->venta)->assertOk();

        // 10 a 8 y 3 a 6.
        $this->assertSame('7.5385', $this->promedio($this->repuesto));
    }

    public function test_solo_el_admin_anula_y_con_motivo(): void
    {
        $this->anular($this->venta, 'vendedor')->assertForbidden();
        $this->anular($this->venta, motivo: 'no')->assertUnprocessable()->assertJsonValidationErrors(['motivo']);

        $this->assertSame('5.000', $this->stock($this->repuesto));
    }

    public function test_no_se_anula_dos_veces(): void
    {
        $primera = $this->anular($this->venta, clave: 'anular-venta-1')->assertOk()->json();
        $this->anular($this->venta, clave: 'anular-venta-1')->assertOk()->assertExactJson($primera);
        $this->anular($this->venta)->assertUnprocessable()->assertJsonPath('message', 'Esa venta ya está anulada.');

        $this->assertSame('8.000', $this->stock($this->repuesto));
    }

    public function test_con_la_caja_cerrada_ya_no_se_anula(): void
    {
        $this->cerrar($this->caja, '130')->assertOk();
        // Otra caja abierta no cambia nada: la venta es de la anterior.
        $this->abrir();

        $this->anular($this->venta)->assertUnprocessable()
            ->assertJsonPath('message', 'La caja de esa venta ya se cerró: se corrige con nota de crédito.');
        $this->assertSame('5.000', $this->stock($this->repuesto));
    }
}
