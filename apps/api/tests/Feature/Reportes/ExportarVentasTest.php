<?php

namespace Tests\Feature\Reportes;

use App\Actions\Reportes\ExportarVentas;
use App\Actions\Reportes\Periodo;
use Generator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use RuntimeException;
use Tests\Feature\Comprobantes\ConEmision;
use Tests\TestCase;

/** El CSV del periodo: un renglón por documento, que suma lo mismo que la pantalla. */
class ExportarVentasTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-03-15T17:00:00Z'); // mediodía del 15 en Lima
        $this->activarEmision();
        DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '07', 'serie' => 'BC01']);
        $this->abrir();
        $this->filtro = $this->repuesto('11.80', stock: '50');
    }

    public function test_es_un_csv_que_excel_abre_con_un_renglon_por_documento(): void
    {
        $cliente = $this->cliente('1', '01234567', 'Ana Pérez, "la vecina"');
        // El 10 a las 23:30 de Lima ya es 11 en UTC.
        $this->venta_del('2026-03-11T04:30:00Z', 2, [$this->pago('efectivo', '23.60')], ['cliente_id' => $cliente]);

        $respuesta = $this->exportar()->assertOk();

        $respuesta->assertHeader('Content-Type', 'text/csv; charset=UTF-8')
            ->assertHeader('Content-Disposition', 'attachment; filename=ventas-2026-03-01-a-2026-03-15.csv');
        $texto = $respuesta->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBFFecha,Hora,Documento,", $texto);
        $this->assertStringEndsWith("\r\n", $texto);
        [$fila] = $this->filas($texto);
        $this->assertSame([
            'Fecha' => '2026-03-10', 'Hora' => '23:30', 'Documento' => 'Boleta', 'Serie' => 'B001', 'Número' => '1',
            'Corrige' => '', 'Venta' => $fila['Venta'], 'Tipo doc.' => 'DNI', 'N.° doc.' => '="01234567"',
            'Cliente' => 'Ana Pérez, "la vecina"', 'Gravada' => '20.00', 'Exonerada' => '0.00', 'Inafecta' => '0.00',
            'IGV' => '3.60', 'Total' => '23.60', 'Efectivo' => '23.60', 'Yape' => '0.00', 'Plin' => '0.00', 'Tarjeta' => '0.00',
            'Depósito' => '0.00', 'Vendedor' => $this->persona('vendedor')->nombre, 'Estado' => 'Completada',
            'Estado SUNAT' => $fila['Estado SUNAT'],
        ], $fila);
        $this->assertStringEndsWith('(pruebas)', $fila['Estado SUNAT']);
    }

    public function test_las_notas_restan_y_las_columnas_suman_lo_mismo_que_la_pantalla(): void
    {
        $primera = $this->venta_del('2026-03-02T15:00:00Z', 3, [$this->pago('efectivo', '35.40')]);
        $this->venta_del('2026-03-12T15:00:00Z', 1, [$this->pago('yape', '11.80')]);
        // Devuelta entera con su caja abierta: queda anulada, y su nota la deja en cero.
        $anulada = $this->venta_del('2026-03-13T15:00:00Z', 1, [$this->pago('yape', '11.80')]);
        $this->devolver($anulada, 1);
        $this->devolver($primera, 1, 'yape');
        DB::table('comprobantes')->where('tipo', '07')->update(['emitido_en' => '2026-03-14T15:00:00Z']);

        $filas = $this->filas($this->exportar()->streamedContent());

        $this->assertSame(['Boleta', 'Boleta', 'Boleta', 'Nota de crédito', 'Nota de crédito'], array_column($filas, 'Documento'));
        $this->assertSame(['Completada', 'Completada', 'Anulada'], array_slice(array_column($filas, 'Estado'), 0, 3));
        $this->assertSame(['11.80', '0.00'], [$filas[2]['Total'], $filas[2]['Yape']]);
        $this->assertSame(['-11.80', '0.00', 'B001-3'], [$filas[3]['Total'], $filas[3]['Yape'], $filas[3]['Corrige']]);
        $this->assertSame(['-11.80', '-11.80', 'B001-1'], [$filas[4]['Total'], $filas[4]['Yape'], $filas[4]['Corrige']]);

        $reporte = $this->sesionDe('admin')->getJson('/api/reportes/ventas')->json();
        $suma = fn (string $columna) => number_format(array_sum(array_column($filas, $columna)), 2, '.', '');
        $this->assertSame($reporte['periodo']['neto'], $suma('Total'));
        $medios = array_column($reporte['por_medio'], 'neto', 'medio');
        $this->assertSame([$medios['efectivo'], $medios['yape']], [$suma('Efectivo'), $suma('Yape')]);
    }

    public function test_lo_anulado_sin_nota_sale_en_cero_para_no_dejar_huecos(): void
    {
        $venta = $this->venta_del('2026-03-12T15:00:00Z', 1, [$this->pago('yape', '11.80')]);
        DB::table('comprobantes')->update(['estado_sunat' => 'rechazado']);
        $this->anular($venta['id'])->assertOk();

        [$fila] = $this->filas($this->exportar()->streamedContent());

        $this->assertSame(['B001', '1', '0.00', '0.00', '0.00', 'Anulada'],
            [$fila['Serie'], $fila['Número'], $fila['Total'], $fila['IGV'], $fila['Yape'], $fila['Estado']]);
    }

    public function test_un_texto_que_parece_formula_no_se_ejecuta(): void
    {
        $cliente = $this->cliente('7', '+51999', '=HYPERLINK("http://ejemplo.pe")');
        $this->venta_del('2026-03-12T15:00:00Z', 1, [$this->pago('yape', '11.80')], ['cliente_id' => $cliente]);
        DB::table('usuarios')->where('id', $this->persona('vendedor')->id)->update(['nombre' => '@Vendedora']);

        [$fila] = $this->filas($this->exportar()->streamedContent());

        $this->assertSame(["'=HYPERLINK(\"http://ejemplo.pe\")", "'+51999", "'@Vendedora"],
            [$fila['Cliente'], $fila['N.° doc.'], $fila['Vendedor']]);
    }

    public function test_va_por_bloques_sin_repetir_ni_saltar_y_sin_consultar_por_fila(): void
    {
        foreach (range(1, 3) as $i) {
            $this->venta_del('2026-03-12T15:00:00Z', 1, [$this->pago('yape', '11.80')]);
        }
        $conTres = $this->consultas();
        $this->venta_del('2026-03-12T15:00:00Z', 1, [$this->pago('yape', '11.80')]);
        $this->assertSame($conTres, $this->consultas());

        // Con bloques de dos y todo en el mismo instante.
        $this->app->bind(ExportarVentas::class, fn () => new ExportarVentas(bloque: 2));
        $numeros = array_column($this->filas($this->exportar()->streamedContent()), 'Número');

        $this->assertSame(['1', '2', '3', '4'], $numeros);
    }

    public function test_si_se_corta_a_medias_lo_dice_en_la_ultima_linea(): void
    {
        $this->app->bind(ExportarVentas::class, fn () => new class extends ExportarVentas
        {
            public function __invoke(Periodo $periodo): Generator
            {
                yield ['2026-03-12'];
                throw new RuntimeException('Se cayó la base');
            }
        });

        $this->assertStringEndsWith(
            "2026-03-12\r\n\"ARCHIVO INCOMPLETO: vuelve a descargarlo\"\r\n", $this->exportar()->streamedContent(),
        );
    }

    public function test_respeta_las_fechas_y_el_tope_de_un_ano(): void
    {
        $this->venta_del('2026-02-28T15:00:00Z', 1, [$this->pago('yape', '11.80')]);

        $this->assertCount(0, $this->filas($this->exportar()->streamedContent()));
        $this->assertCount(1, $this->filas($this->exportar('desde=2026-02-01&hasta=2026-02-28')->streamedContent()));
        $this->exportar('desde=2025-03-15&hasta=2026-03-15')->assertUnprocessable();
    }

    public function test_solo_el_admin_y_el_contador(): void
    {
        $this->exportar(rol: 'contador')->assertOk();
        foreach (['vendedor', 'almacenero'] as $rol) {
            $this->exportar(rol: $rol)->assertForbidden();
        }
    }

    private function venta_del(string $momento, int $unidades, array $pagos, array $extra = []): array
    {
        $venta = $this->envio('/api/ventas', [
            'lineas' => [$this->item($this->filtro, $unidades, '11.80')], 'pagos' => $pagos, ...$extra,
        ])->assertCreated()->json('venta');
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

    private function exportar(string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->sesionDe($rol)->getJson("/api/reportes/ventas/csv?{$consulta}");
    }

    private function consultas(): int
    {
        $sesion = $this->sesionDe('admin');
        DB::flushQueryLog();
        DB::enableQueryLog();
        $sesion->getJson('/api/reportes/ventas/csv')->streamedContent();
        DB::disableQueryLog();

        return count(DB::getQueryLog());
    }

    /** @return list<array<string, string>> cada renglón por el nombre de su columna */
    private function filas(string $csv): array
    {
        $archivo = fopen('php://memory', 'r+');
        fwrite($archivo, substr($csv, 3));
        rewind($archivo);
        $titulos = fgetcsv($archivo, escape: '');
        $filas = [];
        while (($celdas = fgetcsv($archivo, escape: '')) !== false) {
            $filas[] = array_combine($titulos, $celdas);
        }

        return $filas;
    }
}
