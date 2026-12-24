<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\Feature\Compras\ConCompras;
use Tests\TestCase;

/** La regla de todo listado: paginado en el servidor, con tope y sin una consulta por fila. */
class ListadosTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    /** Tres filas en cada listado. Devuelve ruta => dónde vienen las filas. */
    private function sembrar(): array
    {
        $repuestos = [$this->crear()['id'], $this->crear()['id'], $this->crear()['id']];
        $this->proveedor('20000001024');
        $this->proveedor('20000001032');
        foreach (['1', '2', '3'] as $numero) {
            $compra = $this->borrador([$this->linea($repuestos[0], 1, 10)], ['numero' => $numero]);
            $this->registrar($compra)->assertOk();
        }
        foreach ([$repuestos[1], $repuestos[2], $repuestos[1]] as $repuesto) {
            $this->ingresar($repuesto, clave: $this->clave())->assertCreated();
        }
        // Los tres quedan por debajo de su mínimo.
        DB::table('repuestos')->whereIn('id', $repuestos)->update(['stock_minimo' => 1000]);
        $this->usuario('vendedor');
        $this->usuario('almacenero');

        return [
            '/api/repuestos' => 'repuestos',
            '/api/proveedores' => 'proveedores',
            '/api/compras' => 'compras',
            '/api/ingresos-rapidos' => 'ingresos',
            "/api/repuestos/{$repuestos[0]}/costos" => 'costos',
            "/api/repuestos/{$repuestos[0]}/kardex" => 'movimientos',
            '/api/conteo' => 'pendientes',
            '/api/stock-minimo' => 'repuestos',
            '/api/usuarios' => 'usuarios',
        ];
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
            $primera = $this->como('admin')->getJson("{$ruta}?per_page=2")->assertOk()->json();
            $segunda = $this->como('admin')->getJson("{$ruta}?per_page=2&page=2")->assertOk()->json();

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
            $this->como('admin')->getJson("{$ruta}?per_page=100000")->assertOk()->assertJsonPath('por_pagina', 100);
            $respuesta = $this->como('admin')->getJson("{$ruta}?page=-4&per_page=abc")->assertOk()->assertJsonPath('pagina', 1);
            $this->assertGreaterThanOrEqual(10, $respuesta->json('por_pagina'), $ruta);
        }
    }

    public function test_traer_mas_filas_no_hace_mas_consultas(): void
    {
        foreach (array_keys($this->sembrar()) as $ruta) {
            $this->assertSame($this->consultas("{$ruta}?per_page=1"), $this->consultas("{$ruta}?per_page=3"), $ruta);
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
