<?php

namespace Tests\Feature\Reportes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Comprobantes\ConEmision;
use Tests\TestCase;

/** Lo vendido por día de Lima, sin las ventas anuladas y con lo devuelto en la fecha de su nota. */
class ReporteVentasTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    private const NADA = ['ventas' => 0, 'total' => '0.00', 'devoluciones' => '0.00', 'neto' => '0.00'];

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-03-15T17:00:00Z'); // mediodía del 15 en Lima
        $this->activarEmision();
        DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '07', 'serie' => 'BC01']);
        $this->abrir();
        $this->filtro = $this->repuesto('10', stock: '50');

        $this->venta_del('2026-02-28T15:00:00Z', 1, [$this->pago('yape', '10')]);
        // El 10 a las 23:30 de Lima ya es 11 en UTC.
        $primera = $this->venta_del('2026-03-11T04:30:00Z', 2, [$this->pago('efectivo', '20')]);
        $this->venta_del('2026-03-12T15:00:00Z', 1, [$this->pago('yape', '10')], 'admin');
        $this->venta_del('2026-03-15T14:00:00Z', 3, [$this->pago('yape', '20'), $this->pago('efectivo', '10')]);
        // Devuelta entera con su caja abierta: queda anulada y no cuenta, ni ella ni su nota.
        $anulada = $this->venta_del('2026-03-15T15:00:00Z', 1, [$this->pago('yape', '10')]);
        $this->devolver($anulada, 1);
        // Hoy se devuelve una unidad de la venta del día 10.
        $this->devolver($primera, 1, 'yape');
        DB::table('comprobantes')->where('tipo', '07')->update(['emitido_en' => '2026-03-15T16:00:00Z']);
    }

    public function test_hoy_y_el_periodo_restan_lo_devuelto_el_dia_de_la_nota(): void
    {
        $reporte = $this->resumen()->assertOk()->json();

        // Sin fechas: del primero del mes a hoy.
        $this->assertSame(['2026-03-01', '2026-03-15'], [$reporte['desde'], $reporte['hasta']]);
        $this->assertSame(['ventas' => 1, 'total' => '30.00', 'devoluciones' => '10.00', 'neto' => '20.00'], $reporte['hoy']);
        $this->assertSame(['ventas' => 3, 'total' => '60.00', 'devoluciones' => '10.00', 'neto' => '50.00'], $reporte['periodo']);
    }

    public function test_separa_por_medio_de_pago_y_por_vendedor(): void
    {
        $reporte = $this->resumen()->assertOk()->json();

        $medios = collect($reporte['por_medio'])->keyBy('medio');
        $this->assertSame(['efectivo', 'yape', 'plin', 'tarjeta', 'deposito'], $medios->keys()->all());
        $this->assertSame(['medio' => 'efectivo', 'cobrado' => '30.00', 'devuelto' => '0.00', 'neto' => '30.00'], $medios['efectivo']);
        $this->assertSame(['medio' => 'yape', 'cobrado' => '30.00', 'devuelto' => '10.00', 'neto' => '20.00'], $medios['yape']);
        // Lo devuelto se le resta a quien hizo la venta, no a quien emitió la nota.
        $this->assertSame([
            ['vendedor_id' => $this->persona('vendedor')->id, 'nombre' => $this->persona('vendedor')->nombre,
                'ventas' => 2, 'total' => '50.00', 'devoluciones' => '10.00', 'neto' => '40.00'],
            ['vendedor_id' => $this->persona('admin')->id, 'nombre' => $this->persona('admin')->nombre,
                'ventas' => 1, 'total' => '10.00', 'devoluciones' => '0.00', 'neto' => '10.00'],
        ], $reporte['por_vendedor']);
    }

    public function test_por_dia_corta_en_lima_incluye_los_dias_sin_ventas_y_pagina(): void
    {
        $rango = 'desde=2026-03-10&hasta=2026-03-12';

        $primera = $this->porDia("{$rango}&per_page=2")->assertOk()->json();
        $segunda = $this->porDia("{$rango}&per_page=2&page=2")->assertOk()->json();

        $this->assertSame([3, 1, 2], [$primera['total'], $primera['pagina'], $primera['por_pagina']]);
        $this->assertSame([
            ['fecha' => '2026-03-12', 'ventas' => 1, 'total' => '10.00', 'devoluciones' => '0.00', 'neto' => '10.00'],
            ['fecha' => '2026-03-11', ...self::NADA],
        ], $primera['dias']);
        $this->assertSame(
            [['fecha' => '2026-03-10', 'ventas' => 1, 'total' => '20.00', 'devoluciones' => '0.00', 'neto' => '20.00']],
            $segunda['dias'],
        );
        $hoy = $this->porDia('desde=2026-03-15&hasta=2026-03-15')->json('dias.0');
        $this->assertSame(['10.00', '20.00'], [$hoy['devoluciones'], $hoy['neto']]);
    }

    public function test_un_periodo_sin_ventas_va_en_cero_y_otro_solo_trae_el_suyo(): void
    {
        $vacio = $this->resumen('desde=2026-01-01&hasta=2026-01-31')->assertOk()->json();
        $febrero = $this->resumen('hasta=2026-02-28')->assertOk()->json();

        $this->assertSame(self::NADA, $vacio['periodo']);
        $this->assertSame([], $vacio['por_vendedor']);
        $this->assertSame(['0.00'], collect($vacio['por_medio'])->pluck('neto')->unique()->all());
        $this->assertSame('2026-02-01', $febrero['desde']);
        $this->assertSame('10.00', $febrero['periodo']['neto']);
    }

    public function test_el_rango_es_de_un_ano_como_mucho(): void
    {
        $this->resumen('desde=2025-03-16&hasta=2026-03-15')->assertOk();

        foreach (['desde=2025-03-15&hasta=2026-03-15', 'desde=2026-03-02&hasta=2026-03-01', 'desde=ayer', 'hasta[]=1'] as $consulta) {
            $this->resumen($consulta)->assertUnprocessable();
            $this->porDia($consulta)->assertUnprocessable();
        }
    }

    public function test_una_fecha_que_no_sirve_se_explica_en_espanol(): void
    {
        $this->resumen('desde=2030-01-01')->assertJsonValidationErrors(['desde' => 'La fecha inicial no puede ser posterior a la final.']);
        $this->resumen('desde=ayer')->assertJsonValidationErrors(['desde' => 'La fecha inicial no es válida.']);
        $this->resumen('hasta=ayer')->assertJsonValidationErrors(['hasta' => 'La fecha final no es válida.']);
    }

    public function test_solo_el_admin_y_el_contador(): void
    {
        $this->resumen(rol: 'contador')->assertOk();
        $this->porDia(rol: 'contador')->assertOk();
        foreach (['vendedor', 'almacenero'] as $rol) {
            $this->resumen(rol: $rol)->assertForbidden();
            $this->porDia(rol: $rol)->assertForbidden();
        }
    }

    private function venta_del(string $momento, int $unidades, array $pagos, string $rol = 'vendedor'): array
    {
        $venta = $this->vender([$this->item($this->filtro, $unidades, '10')], $pagos, $rol)->assertCreated()->json('venta');
        DB::table('ventas')->where('id', $venta['id'])->update(['created_at' => $momento]);

        return $venta;
    }

    private function devolver(array $venta, int $unidades, ?string $medio = null): void
    {
        $this->envio("/api/ventas/{$venta['id']}/notas-credito", [
            'lineas' => [['venta_detalle_id' => $venta['lineas'][0]['id'], 'cantidad' => $unidades]],
            'motivo' => 'Devolución del cliente', 'devolucion_medio' => $medio,
        ], rol: 'admin')->assertCreated();
    }

    private function resumen(string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->sesionDe($rol)->getJson("/api/reportes/ventas?{$consulta}");
    }

    private function porDia(string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->sesionDe($rol)->getJson("/api/reportes/ventas/por-dia?{$consulta}");
    }
}
