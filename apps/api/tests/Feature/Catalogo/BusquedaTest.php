<?php

namespace Tests\Feature\Catalogo;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BusquedaTest extends TestCase
{
    use ConRepuestos, RefreshDatabase;

    private function buscar(string $texto): array
    {
        return array_column(
            $this->como('vendedor')->getJson('/api/repuestos?q='.urlencode($texto))->assertOk()->json('repuestos'),
            'sku',
        );
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->crear(['sku' => 'PRG-BUJ-001', 'nombre' => 'Bujía de iridio', 'marca' => 'NGK', 'codigos' => [
            ['tipo' => 'oem', 'codigo' => '90919-01253'], ['tipo' => 'barras', 'codigo' => '7750000000035'],
        ]]);
        $this->crear(['sku' => 'PRG-FLT-001', 'nombre' => 'Filtro de aceite', 'marca' => 'Mann Filter', 'codigos' => [
            ['tipo' => 'alterno', 'codigo' => 'W 68/3'],
        ]]);
        $this->crear(['sku' => 'PRG-FLT-002', 'nombre' => 'Filtro de aire', 'marca' => 'Bosch']);
    }

    public function test_por_nombre_y_marca_sin_tildes_ni_orden(): void
    {
        $this->assertSame(['PRG-BUJ-001'], $this->buscar('bujia'));
        $this->assertSame(['PRG-BUJ-001'], $this->buscar('ngk BUJÍA'));
        $this->assertSame(['PRG-FLT-001'], $this->buscar('filtro mann'));
        $this->assertSame(['PRG-FLT-001', 'PRG-FLT-002'], $this->buscar('filtro'));
    }

    public function test_por_sku_y_codigos_sin_importar_guiones(): void
    {
        $this->assertSame(['PRG-BUJ-001'], $this->buscar('prgbuj001'));
        $this->assertSame(['PRG-BUJ-001'], $this->buscar('9091901253'));
        $this->assertSame(['PRG-BUJ-001'], $this->buscar('90919 0125'));
        $this->assertSame(['PRG-BUJ-001'], $this->buscar('7750000000035'));
        $this->assertSame(['PRG-FLT-001'], $this->buscar('w68-3'));
    }

    public function test_la_coincidencia_exacta_va_primero(): void
    {
        $this->crear(['sku' => 'PRG-AAA-001', 'nombre' => 'Anillo', 'codigos' => [['tipo' => 'parte', 'codigo' => 'W6830']]]);

        $this->assertSame(['PRG-FLT-001', 'PRG-AAA-001'], $this->buscar('W683'));
    }

    public function test_los_comodines_no_traen_todo(): void
    {
        foreach (['%', '_', '---', 'no existe'] as $texto) {
            $this->assertSame([], $this->buscar($texto), $texto);
        }
    }

    public function test_pagina_de_25_en_25(): void
    {
        foreach (range(1, 24) as $i) {
            $this->crear(['nombre' => "Arandela {$i}"]);
        }

        $this->como('vendedor')->getJson('/api/repuestos')
            ->assertJsonPath('total', 27)->assertJsonPath('por_pagina', 25)->assertJsonCount(25, 'repuestos');
        $this->como('vendedor')->getJson('/api/repuestos?pagina=2')
            ->assertJsonPath('pagina', 2)->assertJsonCount(2, 'repuestos');
    }

    public function test_entradas_raras_no_rompen(): void
    {
        foreach (['q[]=1', 'pagina=-1', 'pagina=abc', 'pagina=99999999999999999999', 'q='.rawurlencode(str_repeat('a ', 200))] as $consulta) {
            $this->como('vendedor')->getJson("/api/repuestos?{$consulta}")->assertOk();
        }
    }

    public function test_opciones_lista_marcas_y_categorias_por_nombre(): void
    {
        $this->como('vendedor')->getJson('/api/catalogo/opciones')
            ->assertExactJson(['marcas' => ['Bosch', 'Mann Filter', 'NGK'], 'categorias' => []]);
    }
}
