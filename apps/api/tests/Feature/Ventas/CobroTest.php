<?php

namespace Tests\Feature\Ventas;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CobroTest extends TestCase
{
    use ConVentas, RefreshDatabase;

    private int $caja;

    protected function setUp(): void
    {
        parent::setUp();
        $this->caja = $this->abrir();
    }

    public function test_cobrar_descuenta_el_stock_y_guarda_el_igv_incluido(): void
    {
        $filtro = $this->repuesto('23.60', '10', '12.5');

        $venta = $this->vender([$this->item($filtro, 2, '23.60')], [$this->pago('yape', '47.20')])
            ->assertCreated()->assertJsonPath('vuelto', '0.00')->json('venta');

        $this->assertSame('47.20', $venta['total']);
        $this->assertSame('40.00', $venta['op_gravada']);
        $this->assertSame('7.20', $venta['igv']);
        $this->assertSame('8.000', $this->stock($filtro));
        $this->assertDatabaseHas('ventas', ['id' => $venta['id'], 'sesion_caja_id' => $this->caja, 'total' => '47.20']);
        $this->assertDatabaseHas('venta_detalles', ['venta_id' => $venta['id'], 'cantidad' => 2, 'costo_unitario' => 12.5]);
        $this->assertDatabaseHas('movimientos_stock', ['repuesto_id' => $filtro, 'tipo' => 'venta', 'cantidad' => -2]);
        $this->assertDatabaseHas('auditoria', ['accion' => 'venta.registrada', 'entidad_id' => $venta['id']]);
    }

    public function test_lo_exonerado_y_lo_inafecto_no_llevan_igv(): void
    {
        $gravado = $this->repuesto('11.80');
        $exonerado = $this->repuesto('5', datos: []);
        $inafecto = $this->repuesto('3');
        DB::table('repuestos')->where('id', $exonerado)->update(['afectacion_igv' => '20']);
        DB::table('repuestos')->where('id', $inafecto)->update(['afectacion_igv' => '30']);

        $venta = $this->vender([
            $this->item($gravado, 1, '11.80'), $this->item($exonerado, 1, '5'), $this->item($inafecto, 1, '3'),
        ], [$this->pago('plin', '19.80')])->assertCreated()->json('venta');

        $this->assertSame(['10.00', '5.00', '3.00', '1.80'], [
            $venta['op_gravada'], $venta['op_exonerada'], $venta['op_inafecta'], $venta['igv'],
        ]);
    }

    public function test_pago_mixto_con_vuelto_guarda_solo_lo_cobrado(): void
    {
        $pastillas = $this->repuesto('50');

        $respuesta = $this->vender([$this->item($pastillas, 2, '50')], [
            $this->pago('tarjeta', '30'), $this->pago('yape', '20.50'), $this->pago('efectivo', '100'),
        ])->assertCreated()->assertJsonPath('vuelto', '50.50');

        $pagos = collect($respuesta->json('venta.pagos'))->pluck('monto', 'medio')->all();
        $this->assertSame(['tarjeta' => '30.00', 'yape' => '20.50', 'efectivo' => '49.50'], $pagos);
        $this->assertSame('49.50', DB::table('venta_pagos')->where('medio', 'efectivo')->value('monto'));
    }

    public function test_en_efectivo_se_redondea_a_favor_del_cliente_y_queda_como_rebaja(): void
    {
        $empaque = $this->repuesto('12.35');

        $venta = $this->vender([$this->item($empaque, 1, '12.35')], [$this->pago('efectivo', '20')])
            ->assertCreated()->assertJsonPath('vuelto', '7.70')->json('venta');

        $this->assertSame(['12.30', '0.05', '0.05'], [$venta['total'], $venta['redondeo'], $venta['descuento']]);
        $this->assertSame('12.30', $venta['lineas'][0]['total']);
        $this->assertSame('12.30', $venta['pagos'][0]['monto']);
    }

    public function test_solo_se_redondea_la_parte_en_efectivo(): void
    {
        $empaque = $this->repuesto('12.35');

        $venta = $this->vender(
            [$this->item($empaque, 1, '12.35')], [$this->pago('yape', '10'), $this->pago('efectivo', '2.30')],
        )->assertCreated()->assertJsonPath('vuelto', '0.00')->json('venta');

        $this->assertSame(['12.30', '0.05'], [$venta['total'], $venta['redondeo']]);
        $this->assertSame('2.30', $venta['pagos'][1]['monto']);
    }

    public function test_sin_efectivo_no_se_redondea(): void
    {
        $empaque = $this->repuesto('12.35');

        $this->vender([$this->item($empaque, 1, '12.35')], [$this->pago('tarjeta', '12.35')])
            ->assertCreated()->assertJsonPath('venta.total', '12.35')->assertJsonPath('venta.redondeo', '0.00');
    }

    public function test_los_pagos_tienen_que_cuadrar_con_el_total(): void
    {
        $filtro = $this->repuesto('40');
        $linea = [$this->item($filtro, 1, '40')];

        $this->vender($linea, [$this->pago('efectivo', '39.90')])->assertUnprocessable()
            ->assertJsonPath('errors.pagos.0', 'Falta S/ 0.10 para completar el total.');
        $this->vender($linea, [$this->pago('yape', '41')])->assertUnprocessable()
            ->assertJsonPath('errors.pagos.0', 'Lo cobrado sin efectivo supera el total de S/ 40.00.');
        $this->vender($linea, [$this->pago('yape', '40'), $this->pago('efectivo', '10')])->assertUnprocessable()
            ->assertJsonPath('errors.pagos.0', 'El total ya está cubierto: quita el efectivo.');

        $this->assertDatabaseCount('ventas', 0);
        $this->assertSame('20.000', $this->stock($filtro));
    }

    public function test_el_efectivo_recibido_va_en_monedas_que_existen(): void
    {
        $filtro = $this->repuesto('10');

        $this->vender([$this->item($filtro, 1, '10')], [$this->pago('efectivo', '10.05')])->assertUnprocessable()
            ->assertJsonValidationErrors(['pagos.0.monto' => 'múltiplos de S/ 0.10']);
        $this->vender([$this->item($filtro, 1, '10')], [$this->pago('efectivo', '10.50')])
            ->assertCreated()->assertJsonPath('vuelto', '0.50');
    }

    public function test_no_se_vende_sin_precio_ni_dado_de_baja(): void
    {
        $sinPrecio = $this->repuesto('0');
        $deBaja = $this->repuesto('10', datos: ['activo' => false]);

        $this->vender([$this->item($sinPrecio, 1, '0')], [$this->pago('efectivo', '1')])->assertUnprocessable()
            ->assertJsonValidationErrors(['lineas.0.repuesto_id' => 'no tiene precio']);
        $this->vender([$this->item($deBaja, 1, '10')], [$this->pago('efectivo', '10')])->assertUnprocessable()
            ->assertJsonValidationErrors(['lineas.0.repuesto_id' => 'de baja']);
    }

    public function test_no_se_vende_mas_de_lo_que_hay(): void
    {
        $filtro = $this->repuesto('10', '3');
        $bujia = $this->repuesto('5');

        $this->vender(
            [$this->item($bujia, 1, '5'), $this->item($filtro, '3.001', '10')], [$this->pago('efectivo', '100')],
        )->assertUnprocessable()->assertJsonValidationErrors(['lineas.1.cantidad' => 'hay 3']);

        // Todo o nada: la primera línea tampoco se vendió.
        $this->assertSame('20.000', $this->stock($bujia));
        $this->vender([$this->item($filtro, 3, '10')], [$this->pago('efectivo', '30')])->assertCreated();
        $this->assertSame('0.000', $this->stock($filtro));
    }

    public function test_si_el_precio_cambio_no_cobra_a_ciegas(): void
    {
        $filtro = $this->repuesto('10');

        $this->vender([$this->item($filtro, 1, '9')], [$this->pago('efectivo', '9')])->assertUnprocessable()
            ->assertJsonValidationErrors(['lineas.0.precio_unitario' => 'ahora cuesta S/ 10.00']);
    }

    public function test_el_vendedor_rebaja_hasta_10_por_ciento_por_linea(): void
    {
        $amortiguador = $this->repuesto('100');
        $conRebaja = fn (string $rebaja, string $rol, string $pagado) => $this->vender(
            [$this->item($amortiguador, 1, '100', $rebaja)], [$this->pago('yape', $pagado)], $rol,
        );

        $conRebaja('10.01', 'vendedor', '89.99')->assertUnprocessable()
            ->assertJsonValidationErrors(['lineas.0.descuento' => 'solo el administrador']);
        $conRebaja('10', 'vendedor', '90')->assertCreated()->assertJsonPath('venta.descuento', '10.00');
        $conRebaja('35', 'admin', '65')->assertCreated()->assertJsonPath('venta.total', '65.00');
    }

    public function test_la_rebaja_no_puede_dejar_la_venta_en_cero(): void
    {
        $filtro = $this->repuesto('10');

        $this->vender([$this->item($filtro, 1, '10', '10.01')], [$this->pago('efectivo', '1')], 'admin')
            ->assertUnprocessable()->assertJsonValidationErrors(['lineas.0.descuento']);
        $this->vender([$this->item($filtro, 1, '10', '10')], [$this->pago('efectivo', '1')], 'admin')
            ->assertUnprocessable()->assertJsonValidationErrors(['lineas']);
    }

    public function test_exige_caja_abierta(): void
    {
        $filtro = $this->repuesto('10');
        $this->cerrar($this->caja, '100')->assertOk();

        $this->vender([$this->item($filtro, 1, '10')], [$this->pago('efectivo', '10')])->assertUnprocessable()
            ->assertJsonPath('message', 'No hay caja abierta: ábrela antes de cobrar.');
        $this->assertSame('20.000', $this->stock($filtro));
    }

    public function test_repetir_el_envio_no_vende_dos_veces(): void
    {
        $filtro = $this->repuesto('10');
        $envio = [[$this->item($filtro, 1, '10')], [$this->pago('efectivo', '50')], 'vendedor', 'venta-repetida'];

        $primera = $this->vender(...$envio)->assertCreated()->json();
        $this->vender(...$envio)->assertCreated()->assertExactJson($primera);

        $this->assertDatabaseCount('ventas', 1);
        $this->assertSame('19.000', $this->stock($filtro));
    }

    public function test_lo_cobrado_en_efectivo_entra_al_arqueo(): void
    {
        $filtro = $this->repuesto('36');
        $this->vender([$this->item($filtro, 1, '36')], [$this->pago('efectivo', '50')])->assertCreated();

        $this->cerrar($this->caja, '136')->assertOk()
            ->assertJsonPath('caja.monto_esperado', '136.00')->assertJsonPath('caja.diferencia', '0.00');
    }

    public function test_venden_el_admin_y_el_vendedor(): void
    {
        $filtro = $this->repuesto('10');
        $envio = [[$this->item($filtro, 1, '10')], [$this->pago('efectivo', '10')]];

        $this->vender(...[...$envio, 'almacenero'])->assertForbidden();
        $this->vender(...[...$envio, 'contador'])->assertForbidden();
        $this->vender(...[...$envio, 'admin'])->assertCreated()->assertJsonMissingPath('venta.lineas.0.costo_unitario');
    }

    public function test_el_envio_se_valida(): void
    {
        $filtro = $this->repuesto('10');

        $this->vender([], [])->assertUnprocessable()->assertJsonValidationErrors(['lineas', 'pagos']);
        $this->vender(
            [$this->item($filtro, 1, '10'), $this->item($filtro, 1, '10')],
            [$this->pago('efectivo', '10'), $this->pago('efectivo', '10')],
        )->assertJsonValidationErrors(['lineas.0.repuesto_id', 'pagos.0.medio']);
        $this->vender([$this->item($filtro, '0', '10', '-1')], [$this->pago('cheque', '0')])
            ->assertJsonValidationErrors(['lineas.0.cantidad', 'lineas.0.descuento', 'pagos.0.medio', 'pagos.0.monto']);
    }
}
