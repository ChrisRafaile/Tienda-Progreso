<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Todo lo emitido: se busca, se filtra y se ve qué falta ante SUNAT. */
class ListaComprobantesTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    private array $boleta;

    private array $factura;

    private int $nota;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEmision();
        DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '07', 'serie' => 'BC01']);
        $this->abrir();
        $filtro = $this->repuesto('10', stock: '20');
        $this->boleta = $this->cobrar($filtro, '10')->assertCreated()->json('venta');
        $empresa = $this->cliente('6', '20000002021', 'Transportes de Ejemplo S.A.C.');
        $this->factura = $this->cobrar($filtro, '10', ['comprobante' => 'factura', 'cliente_id' => $empresa])->assertCreated()->json('venta');
        $this->nota = $this->envio("/api/ventas/{$this->boleta['id']}/notas-credito", [
            'lineas' => [['venta_detalle_id' => $this->boleta['lineas'][0]['id'], 'cantidad' => 1]], 'motivo' => 'No debió cobrarse',
        ], rol: 'admin')->assertCreated()->json('nota.id');
    }

    public function test_lista_lo_mas_reciente_primero_con_lo_que_se_necesita(): void
    {
        $filas = $this->listar()->assertOk()->json('comprobantes');

        $this->assertSame(['BC01-1', 'F001-1', 'B001-1'], $this->numeros($filas));
        $this->assertSame([
            'tipo' => '07', 'total' => '10.00', 'estado_sunat' => 'pendiente', 'venta_id' => $this->boleta['id'],
            'modifica' => 'B001-1', 'venta_anulada' => true, 'tiene_xml' => true, 'tiene_cdr' => false,
            'archivo' => '20000001016-07-BC01-1',
        ], array_intersect_key($filas[0], array_flip([
            'tipo', 'total', 'estado_sunat', 'venta_id', 'modifica', 'venta_anulada', 'tiene_xml', 'tiene_cdr', 'archivo',
        ])));
        $this->assertSame(['Transportes de Ejemplo S.A.C.', '20000002021', null], [$filas[1]['cliente'], $filas[1]['documento'], $filas[1]['modifica']]);
        $this->assertArrayNotHasKey('xml_firmado', $filas[0]);
    }

    public function test_filtra_por_tipo_estado_y_dia_de_lima(): void
    {
        DB::table('comprobantes')->where('serie', 'F001')->update(['estado_sunat' => 'rechazado', 'cdr_codigo' => '2335']);
        // 23:30 del 9 de marzo en Lima.
        DB::table('comprobantes')->where('serie', 'B001')->update(['emitido_en' => '2026-03-10T04:30:00Z']);

        $this->assertSame(['F001-1'], $this->numeros($this->listar('tipo=01')->json('comprobantes')));
        $rechazados = $this->listar('estado=rechazado')->json('comprobantes');
        $this->assertSame(['F001-1'], $this->numeros($rechazados));
        $this->assertSame('2335', $rechazados[0]['codigo']);
        $this->assertSame(['B001-1'], $this->numeros($this->listar('desde=2026-03-09&hasta=2026-03-09')->json('comprobantes')));
        $this->listar('tipo=09')->assertStatus(422);
        $this->listar('estado=otro')->assertStatus(422);
        $this->listar('desde=2026-03-10&hasta=2026-03-09')->assertStatus(422);
    }

    public function test_busca_por_numero_documento_o_nombre(): void
    {
        foreach ([
            'F001-1' => ['F001-1'], 'f001' => ['F001-1'], 'b001-1' => ['B001-1'], 'F001-9' => [],
            '1' => ['BC01-1', 'F001-1', 'B001-1'], '20000002021' => ['F001-1'], '2000' => ['F001-1'],
            'transportes ejemplo' => ['F001-1'], 'varios' => ['BC01-1', 'B001-1'], 'nadie' => [],
        ] as $texto => $esperados) {
            $filas = $this->listar('q='.urlencode($texto))->assertOk()->json('comprobantes');

            $this->assertSame($esperados, $this->numeros($filas), (string) $texto);
        }
    }

    public function test_busca_un_documento_con_letras(): void
    {
        DB::table('progreso.comprobantes')->where('tipo', '03')
            ->update(['cliente_tipo_documento' => '7', 'cliente_documento' => 'AB123456']);

        $this->assertSame(['B001-1'], $this->numeros($this->listar('q=ab1234')->assertOk()->json('comprobantes')));
    }

    public function test_solo_muestra_el_ambiente_en_uso(): void
    {
        config(['negocio.sunat_ambiente' => 'produccion']);

        $this->listar()->assertOk()->assertJsonPath('total', 0);
        $this->resumen()->assertExactJson(['pendientes' => 0, 'pendiente_desde' => null, 'rechazados' => 0]);
    }

    public function test_el_resumen_cuenta_lo_que_falta_ante_sunat(): void
    {
        DB::table('comprobantes')->where('serie', 'B001')->update(['emitido_en' => '2026-03-10T04:30:00Z']);

        $this->resumen()->assertJsonPath('pendientes', 3)->assertJsonPath('rechazados', 0)
            ->assertJsonPath('pendiente_desde', '2026-03-10T04:30:00+00:00');

        DB::table('comprobantes')->where('id', '<>', $this->nota)->update(['estado_sunat' => 'aceptado']);
        DB::table('comprobantes')->where('id', $this->nota)->update(['estado_sunat' => 'rechazado']);
        $this->resumen()->assertExactJson(['pendientes' => 0, 'pendiente_desde' => null, 'rechazados' => 1]);
    }

    public function test_un_rechazo_ya_resuelto_con_la_anulacion_no_sigue_avisando(): void
    {
        DB::table('comprobantes')->where('serie', 'F001')->update(['estado_sunat' => 'rechazado']);
        $this->resumen()->assertJsonPath('rechazados', 1);

        $this->anular($this->factura['id'])->assertOk();

        $this->resumen()->assertJsonPath('rechazados', 0);
    }

    public function test_solo_el_admin_y_el_contador(): void
    {
        $this->listar(rol: 'contador')->assertOk();
        foreach (['vendedor', 'almacenero'] as $rol) {
            $this->listar(rol: $rol)->assertForbidden();
            $this->resumen($rol)->assertForbidden();
        }
    }

    private function listar(string $consulta = '', string $rol = 'admin'): TestResponse
    {
        return $this->sesionDe($rol)->getJson("/api/comprobantes?{$consulta}");
    }

    private function resumen(string $rol = 'contador'): TestResponse
    {
        return $this->sesionDe($rol)->getJson('/api/comprobantes/resumen');
    }

    private function numeros(array $filas): array
    {
        return array_map(fn (array $fila) => "{$fila['serie']}-{$fila['numero']}", $filas);
    }
}
