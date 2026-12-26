<?php

namespace Tests\Feature\Reportes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Comprobantes\ConEmision;
use Tests\TestCase;

/** Margen sin IGV con el costo guardado al vender; lo vendido sin costo conocido va aparte. */
class ReporteMargenTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    private int $filtro;

    private int $pastilla;

    private int $aceite;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-03-15T17:00:00Z'); // mediodía del 15 en Lima
        $this->activarEmision();
        DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '07', 'serie' => 'BC01']);
        $this->abrir();
        $this->filtro = $this->repuesto('11.80', costo: '6', datos: ['nombre' => 'Filtro de aceite', 'categoria' => 'Filtros']);
        $this->pastilla = $this->repuesto('23.60', costo: '0', datos: [
            'nombre' => 'Pastilla de freno', 'marca' => 'Marca Dos', 'categoria' => 'Frenos',
        ]);
        $this->aceite = $this->repuesto('50', costo: '30', datos: ['nombre' => 'Aceite de caja']);
        DB::table('repuestos')->where('id', $this->aceite)->update(['afectacion_igv' => '20']);

        // De febrero: no entra en marzo.
        $this->venta_del('2026-02-28T15:00:00Z', [$this->item($this->filtro, 2, '11.80')], '23.60');
        $primera = $this->venta_del('2026-03-11T04:30:00Z', [$this->item($this->filtro, 3, '11.80')], '35.40');
        $segunda = $this->venta_del('2026-03-12T15:00:00Z', [$this->item($this->pastilla, 2, '23.60')], '47.20');
        $this->venta_del('2026-03-15T14:00:00Z', [
            $this->item($this->aceite, 1, '50'), $this->item($this->filtro, 1, '11.80'),
        ], '61.80');
        // Devuelta entera con su caja abierta: queda anulada y no cuenta, ni ella ni su nota.
        $anulada = $this->venta_del('2026-03-15T15:00:00Z', [$this->item($this->filtro, 1, '11.80')], '11.80');
        $this->devolver($anulada, 1);
        $this->devolver($primera, 1);
        $this->devolver($segunda, 1);
        // El costo de hoy no cambia lo ya vendido.
        DB::table('repuestos')->update(['costo_promedio' => '99']);
    }

    public function test_el_margen_va_sin_igv_con_el_costo_guardado_y_aparte_lo_que_no_lo_tiene(): void
    {
        $this->resumen()->assertOk()->assertExactJson([
            'desde' => '2026-03-01', 'hasta' => '2026-03-15',
            // Filtro 30.00 + pastilla 20.00 + aceite exonerado 50.00.
            'venta' => '100.00', 'venta_con_costo' => '80.00', 'costo' => '48.00', 'margen' => '32.00', 'porcentaje' => '40.0',
            'sin_costo' => '20.00',
        ]);
    }

    public function test_la_base_se_redondea_por_linea_como_en_el_comprobante(): void
    {
        $barato = $this->repuesto('10', costo: '6', datos: ['nombre' => 'Foco', 'marca' => 'Marca Tres']);
        $this->venta_del('2026-03-14T15:00:00Z', [$this->item($barato, 1, '10')], '10');
        $this->venta_del('2026-03-14T16:00:00Z', [$this->item($barato, 1, '10')], '10');

        // 8.47 por cada venta, no 20 / 1.18 = 16.95.
        $this->resumen('marca=Marca Tres')->assertJsonPath('venta', '16.94')->assertJsonPath('margen', '4.94');
    }

    public function test_los_mas_vendidos_por_unidades_o_por_importe(): void
    {
        $filas = $this->lista()->assertOk()->json('filas');

        $this->assertSame(['Filtro de aceite', 'Aceite de caja', 'Pastilla de freno'], array_column($filas, 'nombre'));
        $this->assertSame([
            'id' => $this->filtro, 'nombre' => 'Filtro de aceite', 'sku' => $this->sku($this->filtro), 'unidades' => '3.000',
            'venta' => '30.00', 'costo' => '18.00', 'margen' => '12.00', 'porcentaje' => '40.0', 'sin_costo' => '0.00',
        ], $filas[0]);
        // Sin costo conocido no hay margen que mostrar.
        $this->assertSame([null, null, '20.00'], [$filas[2]['margen'], $filas[2]['porcentaje'], $filas[2]['sin_costo']]);
        $this->assertSame(['Aceite de caja', 'Filtro de aceite', 'Pastilla de freno'],
            array_column($this->lista('orden=importe')->json('filas'), 'nombre'));
    }

    public function test_agrupa_por_marca_o_categoria(): void
    {
        $marcas = $this->lista('agrupar=marca')->assertOk()->json('filas');
        $this->assertSame([['Marca Uno', '4.000', '80.00', '32.00'], ['Marca Dos', '1.000', '20.00', null]],
            array_map(fn (array $f) => [$f['nombre'], $f['unidades'], $f['venta'], $f['margen']], $marcas));

        $categorias = collect($this->lista('agrupar=categoria')->json('filas'))->keyBy('nombre');
        $this->assertEqualsCanonicalizing(['Filtros', 'Frenos', 'Sin categoría'], $categorias->keys()->all());
        $this->assertNull($categorias['Sin categoría']['id']);
        $this->assertSame('50.00', $categorias['Sin categoría']['venta']);
    }

    public function test_filtra_por_marca_y_categoria_el_margen_y_la_lista(): void
    {
        $this->resumen('marca=Marca Uno')->assertJsonPath('venta', '80.00')->assertJsonPath('sin_costo', '0.00');
        $this->resumen('categoria=Frenos')->assertJsonPath('venta', '20.00')->assertJsonPath('margen', null);
        $this->lista('marca=Marca Uno&categoria=Filtros')->assertJsonPath('total', 1)->assertJsonPath('filas.0.nombre', 'Filtro de aceite');
    }

    public function test_pagina_la_lista_y_un_periodo_sin_ventas_va_vacio(): void
    {
        $this->lista('per_page=2&page=2')->assertJsonPath('total', 3)->assertJsonPath('pagina', 2)->assertJsonCount(1, 'filas');
        $this->lista('desde=2026-01-01&hasta=2026-01-31')->assertJsonPath('total', 0)->assertJsonCount(0, 'filas');
        $this->resumen('desde=2026-01-01&hasta=2026-01-31')->assertJsonPath('venta', '0.00')->assertJsonPath('margen', null);
    }

    public function test_rechaza_lo_que_no_entiende(): void
    {
        $this->lista('agrupar=color')->assertJsonValidationErrors(['agrupar' => 'Se agrupa por repuesto, marca o categoría.']);
        $this->lista('orden=precio')->assertJsonValidationErrors(['orden' => 'Se ordena por unidades o por importe.']);
        $this->resumen('marca[]=x')->assertUnprocessable();
        $this->resumen('desde=2030-01-01')->assertJsonValidationErrors('desde');
    }

    public function test_solo_el_admin_y_el_contador(): void
    {
        $this->resumen(rol: 'contador')->assertOk();
        $this->lista(rol: 'contador')->assertOk();
        foreach (['vendedor', 'almacenero'] as $rol) {
            $this->resumen(rol: $rol)->assertForbidden();
            $this->lista(rol: $rol)->assertForbidden();
        }
    }

    private function venta_del(string $momento, array $lineas, string $total): array
    {
        $venta = $this->vender($lineas, [$this->pago('yape', $total)])->assertCreated()->json('venta');
        DB::table('ventas')->where('id', $venta['id'])->update(['created_at' => $momento]);

        return $venta;
    }

    private function devolver(array $venta, int $unidades): void
    {
        $this->envio("/api/ventas/{$venta['id']}/notas-credito", [
            'lineas' => [['venta_detalle_id' => $venta['lineas'][0]['id'], 'cantidad' => $unidades]],
            'motivo' => 'Devolución del cliente', 'devolucion_medio' => 'yape',
        ], rol: 'admin')->assertCreated();
    }

    private function sku(int $repuesto): string
    {
        return DB::table('repuestos')->where('id', $repuesto)->value('sku');
    }

    private function resumen(string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->sesionDe($rol)->getJson("/api/reportes/margen?{$consulta}");
    }

    private function lista(string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->sesionDe($rol)->getJson("/api/reportes/margen/productos?{$consulta}");
    }
}
