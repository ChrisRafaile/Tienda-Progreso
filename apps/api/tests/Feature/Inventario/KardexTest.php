<?php

namespace Tests\Feature\Inventario;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\Feature\Compras\ConCompras;
use Tests\TestCase;

class KardexTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    private function kardex(int $repuesto, string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->como($rol)->getJson("/api/repuestos/{$repuesto}/kardex?{$consulta}");
    }

    /** Un ajuste con la hora que se diga (UTC). */
    private function movimiento(int $repuesto, string $momento, string $cantidad = '1'): void
    {
        DB::table('movimientos_stock')->insert([
            'repuesto_id' => $repuesto, 'tipo' => 'ajuste', 'cantidad' => $cantidad, 'motivo' => 'Prueba de fecha',
            'usuario_id' => $this->usuario('admin')->id, 'created_at' => $momento,
        ]);
    }

    public function test_muestra_los_movimientos_del_mas_nuevo_al_mas_viejo(): void
    {
        $repuesto = $this->crear()['id'];
        $this->conStock($repuesto, '10', '8');
        $this->salida($repuesto, 3);

        $respuesta = $this->kardex($repuesto)->assertOk()->assertJsonPath('total', 2);
        [$salida, $carga] = $respuesta->json('movimientos');

        $this->assertSame(['ajuste', '-3.000', '7.000', 'Salió del anaquel', null], [
            $salida['tipo'], $salida['cantidad'], $salida['stock_resultante'], $salida['motivo'], $salida['documento'],
        ]);
        $this->assertStringStartsWith('Persona', $salida['usuario']);
        $this->assertNotEmpty($salida['fecha']);
        $this->assertSame(['saldo_inicial', '10.000'], [$carga['tipo'], $carga['cantidad']]);
        // El costo no sale por aquí.
        $this->assertStringNotContainsString('costo', $respuesta->getContent());
    }

    public function test_cada_movimiento_de_compra_dice_su_documento_y_la_anulacion_su_motivo(): void
    {
        $repuesto = $this->crear()['id'];
        $compra = $this->borrador([$this->linea($repuesto, 5, 10)]);
        $this->registrar($compra)->assertOk();
        $this->anularCompra($compra)->assertOk();

        [$anulacion, $entrada] = $this->kardex($repuesto)->json('movimientos');

        $documento = ['compra_id' => $compra, 'tipo_documento' => '01', 'serie' => 'F001', 'numero' => '123', 'proveedor' => 'Proveedor 20000001016'];
        $this->assertSame($documento, $entrada['documento']);
        $this->assertSame($documento, $anulacion['documento']);
        $this->assertSame(['anulacion_compra', 'Factura equivocada'], [$anulacion['tipo'], $anulacion['motivo']]);
    }

    public function test_filtra_por_tipo(): void
    {
        $repuesto = $this->crear()['id'];
        $this->conStock($repuesto, '10', '8');
        $this->salida($repuesto, 3);

        $this->kardex($repuesto, 'tipo=ajuste')->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('movimientos.0.tipo', 'ajuste');
    }

    public function test_el_rango_de_fechas_corta_el_dia_en_lima(): void
    {
        $repuesto = $this->crear()['id'];
        $this->movimiento($repuesto, '2026-03-09 15:00:00+00', '1');
        $this->movimiento($repuesto, '2026-03-10 04:30:00+00', '2'); // 9 de marzo, 23:30 en Lima
        $this->movimiento($repuesto, '2026-03-10 05:00:00+00', '3'); // 10 de marzo, 00:00 en Lima

        $cantidades = fn (string $consulta) => array_column($this->kardex($repuesto, $consulta)->assertOk()->json('movimientos'), 'cantidad');

        $this->assertSame(['2.000', '1.000'], $cantidades('hasta=2026-03-09'));
        $this->assertSame(['3.000'], $cantidades('desde=2026-03-10'));
        $this->assertSame(['2.000', '1.000'], $cantidades('desde=2026-03-09&hasta=2026-03-09'));
        $this->assertSame([], $cantidades('desde=2026-03-11'));
    }

    public function test_un_filtro_mal_escrito_no_se_ignora(): void
    {
        $repuesto = $this->crear()['id'];

        $this->kardex($repuesto, 'tipo=otro&desde=ayer')->assertUnprocessable()->assertJsonValidationErrors(['tipo', 'desde']);
        $this->kardex($repuesto, 'desde=2026-03-10&hasta=2026-03-09')->assertUnprocessable()->assertJsonValidationErrors(['hasta']);
    }

    public function test_lo_ven_el_admin_y_el_almacenero(): void
    {
        $repuesto = $this->crear()['id'];

        $this->kardex($repuesto, rol: 'almacenero')->assertOk();
        $this->kardex($repuesto, rol: 'vendedor')->assertForbidden();
        $this->kardex($repuesto, rol: 'contador')->assertForbidden();
        $this->con(null)->getJson("/api/repuestos/{$repuesto}/kardex")->assertUnauthorized();
    }
}
