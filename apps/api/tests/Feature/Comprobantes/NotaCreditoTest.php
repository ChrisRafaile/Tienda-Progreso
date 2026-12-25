<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** La nota de crédito corrige una boleta o factura: devuelve mercadería y dinero. */
class NotaCreditoTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    private int $filtro;

    private int $caja;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEmision();
        foreach (['FC01', 'BC01'] as $serie) {
            DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '07', 'serie' => $serie]);
        }
        $this->caja = $this->abrir();
        $this->filtro = $this->repuesto('3.50', stock: '20', costo: '2', datos: ['nombre' => 'Filtro de aceite']);
    }

    public function test_con_la_caja_abierta_devolver_todo_anula_la_venta(): void
    {
        $venta = $this->venderTres('efectivo', '11.00');

        $nota = $this->emitir($venta, 3)->assertCreated()->json('nota');

        $this->assertSame(['BC01', 1, '10.50', null, '0.00'], [$nota['serie'], $nota['numero'], $nota['total'], $nota['devolucion_medio'], $nota['devolver']]);
        $this->assertDatabaseHas('ventas', ['id' => $venta['id'], 'estado' => 'anulada']);
        $this->assertDatabaseHas('comprobantes', [
            'tipo' => '07', 'motivo_nc' => '01', 'motivo_texto' => 'No debió cobrarse', 'total' => '10.50', 'op_gravada' => '8.90', 'igv' => '1.60',
        ]);
        $this->assertSame('20.000', $this->stock());
        $this->assertDatabaseHas('movimientos_stock', ['tipo' => 'anulacion_venta', 'cantidad' => '3', 'comprobante_id' => $nota['id']]);
        // Anulada, su cobro ya no cuenta en el arqueo: no se anota ningún egreso.
        $this->assertDatabaseCount('movimientos_caja', 0);
    }

    public function test_el_xml_es_una_nota_de_credito_de_esa_boleta(): void
    {
        $venta = $this->venderTres('yape', '10.50');

        $this->emitir($venta, 3)->assertCreated();

        $nota = DB::table('comprobantes')->where('tipo', '07')->first();
        foreach (['<CreditNote', '<cbc:ID>BC01-1</cbc:ID>', '<cbc:ReferenceID>B001-1</cbc:ReferenceID>', 'No debió cobrarse', 'Filtro de aceite', '10.50'] as $parte) {
            $this->assertStringContainsString($parte, $nota->xml_firmado);
        }
        $this->assertNotEmpty($nota->hash_firma);
        $this->assertSame([$this->boleta($venta), '0', 'CLIENTES VARIOS'], [$nota->referencia_id, $nota->cliente_tipo_documento, $nota->cliente_nombre]);
    }

    public function test_devolver_una_parte_en_efectivo_sale_de_la_caja_redondeado_a_favor(): void
    {
        $venta = $this->venderTres('efectivo', '11.00', rebaja: '0.50');

        $nota = $this->emitir($venta, 1, ['devolucion_medio' => 'efectivo'])->assertCreated()->json('nota');

        // Un tercio de 10.00 es 3.33; en monedas se devuelve 3.40.
        $this->assertSame(['3.33', '3.40', 'efectivo'], [$nota['total'], $nota['devolver'], $nota['devolucion_medio']]);
        $this->assertDatabaseHas('movimientos_caja', [
            'sesion_caja_id' => $this->caja, 'tipo' => 'egreso', 'monto' => '3.40',
            'motivo' => "Devolución: nota de crédito BC01-1 (venta n.° {$venta['id']})",
        ]);
        $this->assertDatabaseHas('ventas', ['id' => $venta['id'], 'estado' => 'completada']);
        $this->assertDatabaseHas('movimientos_stock', ['tipo' => 'devolucion', 'cantidad' => '1', 'comprobante_id' => $nota['id']]);
        $this->assertSame('18.000', $this->stock());
        $this->assertDatabaseHas('comprobantes', ['tipo' => '07', 'motivo_nc' => '07']);
    }

    public function test_entre_todas_las_notas_no_se_pasa_de_lo_vendido(): void
    {
        $venta = $this->venderTres('yape', '10.00', rebaja: '0.50');
        $totales = [];
        foreach (range(1, 3) as $vez) {
            $totales[] = $this->emitir($venta, 1, ['devolucion_medio' => 'yape'])->assertCreated()->json('nota.total');
        }

        // La última se lleva lo que falta: entre las tres suman la boleta exacta.
        $this->assertSame(['3.33', '3.33', '3.34'], $totales);
        $this->emitir($venta, 1, ['devolucion_medio' => 'yape'])->assertStatus(422)->assertJsonValidationErrors('lineas.0.cantidad');
        $this->assertSame(3, $this->ultimo('BC01'));
        $this->assertSame('20.000', $this->stock());
        $this->assertDatabaseCount('movimientos_caja', 0);
    }

    public function test_el_detalle_de_la_venta_dice_cuanto_se_ha_devuelto(): void
    {
        $venta = $this->venderTres('yape', '10.50');
        $this->emitir($venta, 1, ['devolucion_medio' => 'yape'])->assertCreated();

        $detalle = $this->sesionDe('admin')->getJson("/api/ventas/{$venta['id']}")->assertOk()->json('venta');

        $this->assertSame(['1.000', '3.50'], [$detalle['lineas'][0]['devuelto'], $detalle['lineas'][0]['devuelto_total']]);
        $this->assertSame(['BC01', 1, '3.50', 'yape'], [
            $detalle['notas'][0]['serie'], $detalle['notas'][0]['numero'], $detalle['notas'][0]['total'], $detalle['notas'][0]['devolucion_medio'],
        ]);
        $this->assertTrue($this->sesionDe('admin')->getJson('/api/ventas')->json('ventas.0.con_nota'));
    }

    public function test_con_la_caja_cerrada_el_efectivo_sale_de_la_caja_de_ahora(): void
    {
        $venta = $this->venderTres('efectivo', '10.50');
        $this->cerrar($this->caja, '110.50')->assertOk();

        $this->emitir($venta, 3, ['devolucion_medio' => 'efectivo'])->assertStatus(422)->assertJsonFragment(['message' => 'Abre la caja para devolver efectivo.']);
        $this->assertSame(0, $this->ultimo('BC01'));
        $this->assertSame('17.000', $this->stock());

        $nueva = $this->abrir();
        $this->emitir($venta, 3, ['devolucion_medio' => 'efectivo'])->assertCreated();

        $this->assertDatabaseHas('movimientos_caja', ['sesion_caja_id' => $nueva, 'tipo' => 'egreso', 'monto' => '10.50']);
        // La venta sigue como estaba en su arqueo; la corrige la nota.
        $this->assertDatabaseHas('ventas', ['id' => $venta['id'], 'estado' => 'completada']);
        $this->assertDatabaseHas('comprobantes', ['tipo' => '07', 'motivo_nc' => '06']);
    }

    public function test_devolver_por_yape_no_toca_la_caja(): void
    {
        $venta = $this->venderTres('yape', '10.50');
        $this->cerrar($this->caja, '100')->assertOk();

        $this->emitir($venta, 3, ['devolucion_medio' => 'yape'])->assertCreated();

        $this->assertDatabaseCount('movimientos_caja', 0);
    }

    public function test_lo_devuelto_sin_efectivo_queda_anotado_en_la_caja_de_ahora(): void
    {
        $venta = $this->venderTres('yape', '10.50');
        $this->emitir($venta, 1, ['devolucion_medio' => 'yape'])->assertCreated();

        $caja = $this->actual('admin')->json('caja');

        // Lo cobrado no cambia; lo devuelto se muestra aparte para cotejar con la app.
        $this->assertSame(['10.50', '3.50', '0.00'], [$caja['otros_medios']['yape'], $caja['devuelto_otros']['yape'], $caja['devuelto_otros']['plin']]);
    }

    public function test_una_venta_con_notas_ya_no_se_anula_desde_la_venta(): void
    {
        $venta = $this->venderTres('yape', '10.50');
        $this->emitir($venta, 1, ['devolucion_medio' => 'yape'])->assertCreated();
        // Aunque SUNAT rechace la boleta: parte de la mercadería ya volvió.
        DB::table('comprobantes')->where('tipo', '03')->update(['estado_sunat' => 'rechazado']);

        $this->anular($venta['id'])->assertStatus(422)
            ->assertJsonFragment(['message' => 'Esta venta ya tiene notas de crédito: lo que falte se devuelve con otra nota.']);
        $this->assertSame('18.000', $this->stock());
    }

    public function test_repetir_el_envio_no_emite_ni_devuelve_dos_veces(): void
    {
        $venta = $this->venderTres('efectivo', '10.50');

        $primera = $this->emitir($venta, 1, ['devolucion_medio' => 'efectivo'], 'nota-repetida-1')->assertCreated()->json('nota');
        $segunda = $this->emitir($venta, 1, ['devolucion_medio' => 'efectivo'], 'nota-repetida-1')->assertCreated()->json('nota');

        $this->assertEquals($primera, $segunda);
        $this->assertDatabaseCount('movimientos_caja', 1);
        $this->assertSame(1, $this->ultimo('BC01'));
        $this->assertSame('18.000', $this->stock());
    }

    public function test_la_factura_se_corrige_con_su_propia_serie(): void
    {
        $empresa = $this->cliente('6', '20000002021', 'Transportes de Ejemplo S.A.C.');
        $venta = $this->cobrar($this->filtro, '3.50', ['comprobante' => 'factura', 'cliente_id' => $empresa])->assertCreated()->json('venta');

        $this->assertSame('FC01', $this->emitir($venta, 1)->assertCreated()->json('nota.serie'));
        $this->assertDatabaseHas('comprobantes', ['serie' => 'FC01', 'cliente_documento' => '20000002021']);
    }

    public function test_solo_el_admin_la_emite(): void
    {
        $venta = $this->venderTres('yape', '10.50');

        foreach (['vendedor', 'contador', 'almacenero'] as $rol) {
            $this->emitir($venta, 1, rol: $rol)->assertForbidden();
        }
        $this->assertDatabaseCount('comprobantes', 1);
    }

    public function test_lo_que_no_se_puede_corregir_no_gasta_numero(): void
    {
        $venta = $this->venderTres('yape', '10.50');

        $this->emitir($venta, 1, ['devolucion_medio' => null])->assertStatus(422)->assertJsonValidationErrors('devolucion_medio');
        $this->emitir($venta, 3, ['motivo' => 'no'])->assertStatus(422)->assertJsonValidationErrors('motivo');
        $this->emitir($venta, 4)->assertStatus(422)->assertJsonValidationErrors('lineas.0.cantidad');
        $this->emitir($venta, 1, ['lineas' => [['venta_detalle_id' => 999999, 'cantidad' => 1]]])->assertStatus(422);

        DB::table('comprobantes')->update(['estado_sunat' => 'rechazado']);
        $this->emitir($venta, 3)->assertStatus(422)->assertJsonFragment(['message' => 'SUNAT rechazó ese comprobante: no hay qué corregir; anula la venta.']);
        DB::table('comprobantes')->update(['estado_sunat' => 'aceptado']);
        DB::table('series_comprobante')->where('serie', 'BC01')->delete();
        $this->emitir($venta, 3)->assertStatus(422);

        $this->assertDatabaseCount('comprobantes', 1);
        $this->assertSame('17.000', $this->stock());
        $this->assertDatabaseHas('ventas', ['id' => $venta['id'], 'estado' => 'completada']);
    }

    public function test_el_admin_y_el_contador_imprimen_la_nota(): void
    {
        $venta = $this->venderTres('yape', '10.50');
        $nota = $this->emitir($venta, 1, ['devolucion_medio' => 'yape'])->assertCreated()->json('nota.id');

        foreach (['admin', 'contador'] as $rol) {
            $html = $this->sesionDe($rol)->getJson("/api/comprobantes/{$nota}/ticket")->assertOk()->json('html');
        }
        foreach (['NOTA DE CRÉDITO ELECTRÓNICA', 'BC01-1', 'Modifica: boleta de venta electrónica B001-1', 'No debió cobrarse', '1 und × 3.50', 'S/ 3.50'] as $texto) {
            $this->assertStringContainsString($texto, $html);
        }
        $this->sesionDe('admin')->get("/api/comprobantes/{$nota}/ticket.pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->sesionDe('vendedor')->getJson("/api/comprobantes/{$nota}/ticket")->assertForbidden();
    }

    /** Tres unidades a S/ 3.50 pagadas con un solo medio. */
    private function venderTres(string $medio, string $recibido, string $rebaja = '0'): array
    {
        $item = $this->item($this->filtro, 3, '3.50', $rebaja);

        return $this->vender([$item], [$this->pago($medio, $recibido)])->assertCreated()->json('venta');
    }

    private function emitir(array $venta, int $cantidad, array $datos = [], ?string $clave = null, string $rol = 'admin'): TestResponse
    {
        return $this->envio("/api/ventas/{$venta['id']}/notas-credito", [
            'lineas' => [['venta_detalle_id' => $venta['lineas'][0]['id'], 'cantidad' => $cantidad]],
            'motivo' => 'No debió cobrarse', ...$datos,
        ], $clave, $rol);
    }

    private function boleta(array $venta): int
    {
        return DB::table('comprobantes')->where(['venta_id' => $venta['id'], 'tipo' => '03'])->value('id');
    }

    private function stock(): string
    {
        return DB::table('repuestos')->where('id', $this->filtro)->value('stock_actual');
    }
}
