<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Una nota rechazada se vuelve a emitir con otro número: solo el documento, nada se mueve otra vez. */
class ReemisionNotaTest extends TestCase
{
    use ConSunat, RefreshDatabase;

    private int $filtro;

    private array $venta;

    private int $rechazada;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEnvio();
        DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '07', 'serie' => 'BC01']);
        $this->abrir();
        $this->filtro = $this->repuesto('3.50', stock: '20', costo: '2', datos: ['nombre' => 'Filtro de aceite']);

        // SUNAT acepta la boleta y rechaza la primera nota; las siguientes, según cada prueba.
        $respuestas = [$this->constancia(), $this->falla('2800', 'Dato no válido')];
        Http::fake([self::SUNAT => function () use (&$respuestas) {
            return array_shift($respuestas) ?? $this->constancia();
        }]);
        $this->venta = $this->vender([$this->item($this->filtro, 3, '3.50')], [$this->pago('efectivo', '11.00')])->assertCreated()->json('venta');
        $this->rechazada = $this->devolver(1)->assertCreated()->json('nota.id');
    }

    public function test_sale_con_otro_numero_y_dice_a_cual_reemplaza(): void
    {
        $this->assertSame('rechazado', $this->comprobante()->estado_sunat);

        $nota = $this->reemitir()->assertCreated()->json('nota');

        $this->assertSame(['BC01', 2, '3.50', $this->rechazada, null], [$nota['serie'], $nota['numero'], $nota['total'], $nota['reemplaza_id'], $nota['devolucion_medio']]);
        $nueva = $this->comprobante();
        $this->assertSame('aceptado', $nueva->estado_sunat);
        $this->assertNotEmpty($nueva->hash_firma);
        foreach (['<cbc:ID>BC01-2</cbc:ID>', '<cbc:ReferenceID>B001-1</cbc:ReferenceID>', 'Pieza equivocada', 'Filtro de aceite', '>3.50<'] as $parte) {
            $this->assertStringContainsString($parte, $nueva->xml_firmado);
        }
        Http::assertSent(fn (Request $envio) => str_contains($envio->body(), '<fileName>20000001016-07-BC01-2.zip</fileName>'));
        $this->assertDatabaseHas('comprobantes', ['id' => $this->rechazada, 'estado_sunat' => 'rechazado', 'numero' => 1]);
        $this->assertDatabaseHas('auditoria', ['accion' => 'nota_credito.reemitida', 'entidad_id' => $nota['id']]);
    }

    public function test_no_vuelve_a_mover_stock_ni_dinero(): void
    {
        $antes = $this->movido();

        $this->reemitir()->assertCreated();

        $this->assertSame($antes, $this->movido());
        // Lo devuelto tampoco se cuenta doble: quedan dos por devolver.
        $this->sesionDe('admin')->getJson("/api/ventas/{$this->venta['id']}")->assertJsonPath('venta.lineas.0.devuelto', '1.000');
        $this->devolver(3)->assertStatus(422);
        $this->devolver(2)->assertCreated();
    }

    public function test_repetir_el_envio_no_emite_dos_ni_se_reemplaza_dos_veces(): void
    {
        $primera = $this->reemitir(clave: 'reemitir-la-nota-1')->assertCreated()->json('nota.id');
        $this->reemitir(clave: 'reemitir-la-nota-1')->assertCreated()->assertJsonPath('nota.id', $primera);
        $this->reemitir()->assertStatus(422)->assertJsonPath('message', 'Esa nota ya se volvió a emitir.');

        $this->assertSame(2, $this->ultimo('BC01'));
    }

    public function test_si_tambien_la_rechazan_se_reemite_la_ultima(): void
    {
        $segunda = $this->reemitir()->assertCreated()->json('nota.id');
        DB::table('comprobantes')->where('id', $segunda)->update(['estado_sunat' => 'rechazado']);
        $antes = $this->movido();

        $tercera = $this->reemitir($segunda)->assertCreated()->json('nota');

        $this->assertSame([3, $segunda, '3.50'], [$tercera['numero'], $tercera['reemplaza_id'], $tercera['total']]);
        $this->assertStringContainsString('Filtro de aceite', $this->comprobante()->xml_firmado);
        $this->assertSame($antes, $this->movido());
    }

    public function test_solo_se_reemite_una_nota_rechazada_del_ambiente_en_uso(): void
    {
        $boleta = DB::table('comprobantes')->where('tipo', '03')->value('id');
        $this->reemitir($boleta)->assertStatus(422);
        config(['negocio.sunat_ambiente' => 'produccion']);
        $this->reemitir()->assertStatus(422);
        config(['negocio.sunat_ambiente' => 'beta']);
        DB::table('comprobantes')->where('id', $this->rechazada)->update(['estado_sunat' => 'aceptado']);
        $this->reemitir()->assertStatus(422);

        $this->assertSame(1, $this->ultimo('BC01'));
    }

    public function test_solo_el_admin(): void
    {
        foreach (['vendedor', 'almacenero', 'contador'] as $rol) {
            $this->reemitir(rol: $rol)->assertForbidden();
        }
    }

    public function test_la_de_una_venta_anulada_tambien_se_reemite(): void
    {
        $this->cobrar($this->filtro, '3.50')->assertCreated();
        $venta = DB::table('ventas')->orderByDesc('id')->value('id');
        $linea = DB::table('venta_detalles')->where('venta_id', $venta)->value('id');
        $nota = $this->envio("/api/ventas/{$venta}/notas-credito", [
            'lineas' => [['venta_detalle_id' => $linea, 'cantidad' => 1]], 'motivo' => 'No debió cobrarse',
        ], rol: 'admin')->assertCreated()->json('nota.id');
        DB::table('comprobantes')->where('id', $nota)->update(['estado_sunat' => 'rechazado']);
        $antes = $this->movido();

        $this->reemitir($nota)->assertCreated();

        $this->assertSame('01', $this->comprobante()->motivo_nc);
        $this->assertSame($antes, $this->movido());
    }

    public function test_la_nueva_se_imprime_y_la_lista_dice_cual_reemplaza_a_cual(): void
    {
        $this->resumen(1);
        $nueva = $this->reemitir()->assertCreated()->json('nota.id');
        $this->resumen(0);

        $html = $this->sesionDe('admin')->getJson("/api/comprobantes/{$nueva}/ticket")->assertOk()->json('html');
        foreach (['BC01-2', 'B001-1', '1 und × 3.50', 'Pieza equivocada', 'data:image/svg+xml'] as $texto) {
            $this->assertStringContainsString($texto, $html);
        }
        $this->sesionDe('admin')->get("/api/comprobantes/{$nueva}/ticket.pdf")->assertOk();
        $filas = $this->sesionDe('contador')->getJson('/api/comprobantes?tipo=07')->json('comprobantes');
        $this->assertSame([['BC01-1', null], [null, 'BC01-2']], array_map(fn ($f) => [$f['reemplaza'], $f['reemplazada_por']], $filas));
    }

    public function test_los_reportes_restan_una_sola_vez(): void
    {
        $reporte = fn (string $cual) => $this->sesionDe('admin')->getJson("/api/reportes/{$cual}")->assertOk()->json();
        $antes = [$reporte('ventas'), $reporte('margen')];
        $this->assertSame('3.50', $antes[0]['periodo']['devoluciones']);

        $this->reemitir()->assertCreated();

        $this->assertSame($antes, [$reporte('ventas'), $reporte('margen')]);
        // En el CSV el importe pasa a la que vale; el efectivo sigue en la que lo movió.
        $csv = $this->sesionDe('admin')->getJson('/api/reportes/ventas/csv')->streamedContent();
        $filas = array_map(fn (string $l) => str_getcsv($l, escape: ''), array_slice(explode("\n", trim($csv)), 1));
        $notas = array_values(array_filter($filas, fn (array $f) => $f[2] === 'Nota de crédito'));
        $this->assertSame([['1', '0.00', '-3.50'], ['2', '-3.50', '0.00']], array_map(fn ($f) => [$f[4], $f[14], $f[15]], $notas));
    }

    private function reemitir(?int $nota = null, ?string $clave = null, string $rol = 'admin'): TestResponse
    {
        return $this->envio('/api/comprobantes/'.($nota ?? $this->rechazada).'/reemision', [], $clave, $rol);
    }

    private function devolver(int $cantidad): TestResponse
    {
        return $this->envio("/api/ventas/{$this->venta['id']}/notas-credito", [
            'lineas' => [['venta_detalle_id' => $this->venta['lineas'][0]['id'], 'cantidad' => $cantidad]],
            'motivo' => 'Pieza equivocada', 'devolucion_medio' => 'efectivo',
        ], rol: 'admin');
    }

    private function resumen(int $rechazados): void
    {
        $this->sesionDe('admin')->getJson('/api/comprobantes/resumen')->assertJsonPath('rechazados', $rechazados);
    }

    /** Todo lo que una nota mueve: kardex, stock, caja y estado de la venta. */
    private function movido(): string
    {
        return json_encode([
            DB::table('movimientos_stock')->orderBy('id')->get(), DB::table('movimientos_caja')->orderBy('id')->get(),
            DB::table('repuestos')->orderBy('id')->pluck('stock_actual'), DB::table('ventas')->orderBy('id')->get(),
            $this->sesionDe('admin')->getJson('/api/cajas/actual')->json(),
        ]);
    }
}
