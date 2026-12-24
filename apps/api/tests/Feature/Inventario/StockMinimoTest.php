<?php

namespace Tests\Feature\Inventario;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\Feature\Compras\ConCompras;
use Tests\TestCase;

class StockMinimoTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    private function repuesto(string $minimo, string $stock, array $datos = []): int
    {
        $id = $this->crear([...$datos, 'stock_minimo' => $minimo])['id'];
        if ($stock !== '0') {
            $this->conStock($id, $stock, '8');
        }

        return $id;
    }

    private function lista(string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->como($rol)->getJson("/api/stock-minimo?{$consulta}");
    }

    private function ids(string $consulta = ''): array
    {
        return array_column($this->lista($consulta)->assertOk()->json('repuestos'), 'id');
    }

    public function test_solo_avisan_los_activos_con_minimo_mayor_que_cero_y_stock_en_el_o_debajo(): void
    {
        $debajo = $this->repuesto('10', '3');
        $igual = $this->repuesto('5', '5');
        $agotado = $this->repuesto('2', '0');
        $this->repuesto('5', '6');
        $this->repuesto('0', '0');
        $baja = $this->repuesto('10', '1');
        DB::table('repuestos')->where('id', $baja)->update(['activo' => false]);

        // Lo más urgente primero: agotado, luego el más lejos de su mínimo.
        $this->assertSame([$agotado, $debajo, $igual], $this->ids());
        $this->lista()->assertJsonPath('total', 3)->assertJsonPath('agotados', 1);
    }

    public function test_cada_fila_trae_lo_justo_para_reponer_y_nada_de_costos(): void
    {
        $this->repuesto('10', '3', ['sku' => 'PRG-MIN-1', 'nombre' => 'Filtro de aire', 'categoria' => 'Filtros', 'ubicacion' => 'P1-E2']);

        $respuesta = $this->lista(rol: 'almacenero')->assertOk();

        $this->assertSame([
            'sku' => 'PRG-MIN-1', 'nombre' => 'Filtro de aire', 'marca' => 'Marca Uno', 'categoria' => 'Filtros',
            'unidad_medida' => 'NIU', 'ubicacion' => 'P1-E2', 'stock_actual' => '3.000', 'stock_minimo' => '10.000',
        ], collect($respuesta->json('repuestos.0'))->except('id')->all());
        $this->assertStringNotContainsString('costo', $respuesta->getContent());
    }

    public function test_filtra_por_texto_categoria_y_anaquel(): void
    {
        $filtro = $this->repuesto('5', '1', [
            'sku' => 'PRG-AAA-1', 'nombre' => 'Filtro de aceite', 'categoria' => 'Filtros', 'ubicacion' => 'P1-E1',
            'codigos' => [['tipo' => 'oem', 'codigo' => '90915-YZZE1']],
        ]);
        $bujia = $this->repuesto('5', '2', ['nombre' => 'Bujía de iridio', 'categoria' => 'Encendido', 'ubicacion' => 'P2-E1']);

        $this->assertSame([$bujia], $this->ids('q=bujia'));
        $this->assertSame([$filtro], $this->ids('q=prg-aaa'));
        $this->assertSame([$filtro], $this->ids('q=90915yzze1'));
        $this->assertSame([$filtro], $this->ids('categoria=filtros'));
        $this->assertSame([$bujia], $this->ids('anaquel=p2'));
        $this->assertSame([], $this->ids('anaquel=%25'));
        $this->assertSame([], $this->ids('categoria=Filtros&anaquel=P2'));
        $this->lista('anaquel=P2')->assertJsonPath('total', 1)->assertJsonPath('agotados', 0);
    }

    public function test_lo_ven_el_admin_y_el_almacenero(): void
    {
        $this->lista(rol: 'almacenero')->assertOk();
        $this->lista(rol: 'vendedor')->assertForbidden();
        $this->lista(rol: 'contador')->assertForbidden();
        $this->con(null)->getJson('/api/stock-minimo')->assertUnauthorized();
    }
}
