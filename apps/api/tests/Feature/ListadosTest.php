<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Ventas\ConVentas;
use Tests\TestCase;

/** La regla de todo listado: paginado en el servidor, con tope y sin una consulta por fila. */
class ListadosTest extends TestCase
{
    use ConVentas, RefreshDatabase;

    /** Tres filas en cada listado. Devuelve ruta => dónde vienen las filas. */
    private function sembrar(): array
    {
        $repuestos = [$this->crear()['id'], $this->crear()['id'], $this->crear()['id']];
        $this->proveedor('20000001024');
        $this->proveedor('20000001032');
        foreach (['00000001', '00000002', '00000003'] as $dni) {
            DB::table('clientes')->insert(['tipo_documento' => '1', 'numero_documento' => $dni, 'nombre' => "Cliente {$dni}"]);
        }
        foreach (['1', '2', '3'] as $numero) {
            $compra = $this->borrador([$this->linea($repuestos[0], 1, 10)], ['numero' => $numero]);
            $this->registrar($compra)->assertOk();
        }
        foreach ([$repuestos[1], $repuestos[2], $repuestos[1]] as $repuesto) {
            $this->ingresar($repuesto, clave: $this->clave())->assertCreated();
        }
        // Los tres quedan por debajo de su mínimo.
        DB::table('repuestos')->whereIn('id', $repuestos)->update(['stock_minimo' => 1000]);
        $tercero = $this->usuario('vendedor')->id;
        $this->usuario('almacenero');
        // Tres cajas cerradas, la primera con tres movimientos y tres ventas.
        $caja = $this->abrir();
        DB::table('repuestos')->whereIn('id', $repuestos)->update(['precio_venta' => 1]);
        // Los otros dos, para que lo más vendido tenga tres filas; el primero al final, y su kardex empieza por ventas.
        foreach ([[1, 'admin'], [2, 'admin'], [0, 'admin'], [0, 'vendedor'], [0, 'vendedor']] as [$i, $rol]) {
            $this->vender([$this->item($repuestos[$i], '0.5', '1')], [$this->pago('yape', '0.50')], $rol)->assertCreated();
        }
        foreach (['1', '2', '3'] as $monto) {
            $this->mover($caja, 'ingreso', $monto)->assertCreated();
        }
        // Un tercero con ventas, para que el filtro de vendedores tenga dos páginas.
        DB::table('ventas')->insert(['sesion_caja_id' => $caja, 'vendedor_id' => $tercero, 'op_gravada' => 1, 'total' => 1]);
        $this->cerrar($caja, '106')->assertOk();
        $this->emitidos();
        foreach (['admin', 'vendedor'] as $rol) {
            $this->cerrar($this->abrir('10', $rol), '10')->assertOk();
        }

        return [
            '/api/repuestos' => 'repuestos',
            '/api/proveedores' => 'proveedores',
            '/api/clientes' => 'clientes',
            '/api/compras' => 'compras',
            '/api/ingresos-rapidos' => 'ingresos',
            "/api/repuestos/{$repuestos[0]}/costos" => 'costos',
            "/api/repuestos/{$repuestos[0]}/kardex" => 'movimientos',
            '/api/conteo' => 'pendientes',
            '/api/stock-minimo' => 'repuestos',
            '/api/usuarios' => 'usuarios',
            '/api/cajas' => 'cajas',
            "/api/cajas/{$caja}/movimientos" => 'movimientos',
            '/api/ventas' => 'ventas',
            '/api/ventas/vendedores' => 'vendedores',
            '/api/comprobantes' => 'comprobantes',
            '/api/reportes/ventas/por-dia?desde='.$this->hace(5).'&hasta='.$this->hace(0) => 'dias',
            '/api/reportes/margen/productos?desde='.$this->hace(5).'&hasta='.$this->hace(0) => 'filas',
        ];
    }

    /** Hay rutas que ya traen su rango. */
    private function con_consulta(string $ruta, string $consulta): string
    {
        return $ruta.(str_contains($ruta, '?') ? '&' : '?').$consulta;
    }

    /** El día de Lima de hace tantos días: los reportes reciben un rango. */
    private function hace(int $dias): string
    {
        return now('America/Lima')->subDays($dias)->toDateString();
    }

    /** Tres comprobantes, escritos como los deja la emisión: aquí solo importa listarlos. */
    private function emitidos(): void
    {
        DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '03', 'serie' => 'B001']);
        foreach (DB::table('ventas')->orderBy('id')->limit(3)->pluck('id') as $i => $venta) {
            DB::table('comprobantes')->insert([
                'venta_id' => $venta, 'ambiente' => 'beta', 'tipo' => '03', 'serie' => 'B001', 'numero' => $i + 1,
                'cliente_tipo_documento' => '0', 'cliente_nombre' => 'CLIENTES VARIOS',
                'op_gravada' => 1, 'op_exonerada' => 0, 'op_inafecta' => 0, 'igv' => 0, 'total' => 1,
            ]);
        }
    }

    private function consultas(string $ruta): int
    {
        $sesion = $this->como('admin');
        DB::flushQueryLog();
        DB::enableQueryLog();
        $sesion->getJson($ruta)->assertOk();
        DB::disableQueryLog();

        return count(DB::getQueryLog());
    }

    public function test_todo_listado_pagina_con_page_y_per_page(): void
    {
        foreach ($this->sembrar() as $ruta => $filas) {
            $primera = $this->como('admin')->getJson($this->con_consulta($ruta, 'per_page=2'))->assertOk()->json();
            $segunda = $this->como('admin')->getJson($this->con_consulta($ruta, 'per_page=2&page=2'))->assertOk()->json();

            $this->assertCount(2, $primera[$filas], $ruta);
            $this->assertSame([1, 2], [$primera['pagina'], $primera['por_pagina']], $ruta);
            $this->assertSame(2, $segunda['pagina'], $ruta);
            $this->assertNotEmpty($segunda[$filas], $ruta);
            $this->assertNotEquals($primera[$filas][0], $segunda[$filas][0], $ruta);
        }
    }

    public function test_el_tamano_tiene_tope_y_lo_ilegible_vale_por_defecto(): void
    {
        foreach ($this->sembrar() as $ruta => $filas) {
            $this->como('admin')->getJson($this->con_consulta($ruta, 'per_page=100000'))->assertOk()->assertJsonPath('por_pagina', 100);
            $respuesta = $this->como('admin')->getJson($this->con_consulta($ruta, 'page=-4&per_page=abc'))->assertOk()->assertJsonPath('pagina', 1);
            $this->assertGreaterThanOrEqual(10, $respuesta->json('por_pagina'), $ruta);
        }
    }

    public function test_traer_mas_filas_no_hace_mas_consultas(): void
    {
        foreach (array_keys($this->sembrar()) as $ruta) {
            $this->assertSame($this->consultas($this->con_consulta($ruta, 'per_page=1')), $this->consultas($this->con_consulta($ruta, 'per_page=3')), $ruta);
        }
    }

    public function test_las_listas_de_la_ficha_tampoco_consultan_por_fila(): void
    {
        [$uno, $dos, $tres] = [$this->crear()['id'], $this->crear()['id'], $this->crear()['id']];
        $enlazar = fn (int $otro) => $this->como('admin')
            ->postJson("/api/repuestos/{$uno}/equivalencias", ['repuesto_id' => $otro])->assertNoContent();
        $enlazar($dos);
        $conUno = $this->consultas("/api/repuestos/{$uno}/equivalencias");
        $enlazar($tres);

        $this->assertSame($conUno, $this->consultas("/api/repuestos/{$uno}/equivalencias"));
    }
}
