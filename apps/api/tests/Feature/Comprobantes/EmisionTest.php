<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EmisionTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEmision();
        $this->abrir();
        $this->filtro = $this->repuesto('23.60');
    }

    public function test_vender_emite_una_boleta_numerada_junto_con_la_venta(): void
    {
        $venta = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta');

        $this->assertSame(['tipo' => '03', 'serie' => 'B001', 'numero' => 1, 'estado_sunat' => 'pendiente'], $venta['comprobante']);
        $this->assertDatabaseHas('comprobantes', [
            'venta_id' => $venta['id'], 'ambiente' => 'beta', 'tipo' => '03', 'serie' => 'B001', 'numero' => 1,
            'cliente_tipo_documento' => '0', 'cliente_documento' => null, 'cliente_nombre' => 'CLIENTES VARIOS',
            'op_gravada' => '20.00', 'igv' => '3.60', 'total' => '23.60', 'estado_sunat' => 'pendiente',
        ]);
        $this->assertSame(1, $this->ultimo('B001'));
    }

    public function test_los_numeros_van_seguidos_desde_el_ultimo_emitido(): void
    {
        DB::table('series_comprobante')->where('serie', 'B001')->update(['ultimo_numero' => 25]);

        $numeros = array_map(fn () => $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.comprobante.numero'), range(1, 3));

        $this->assertSame([26, 27, 28], $numeros);
    }

    public function test_una_venta_rechazada_no_gasta_numero(): void
    {
        $this->cobrar($this->filtro, '20')->assertStatus(422);

        $this->assertSame(0, $this->ultimo('B001'));
        $this->assertDatabaseCount('comprobantes', 0);
        $this->assertSame(1, $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.comprobante.numero'));
    }

    public function test_repetir_el_envio_no_emite_otro_comprobante(): void
    {
        $primera = $this->cobrar($this->filtro, '23.60', clave: 'cobro-repetido-1')->assertCreated()->json();
        $segunda = $this->cobrar($this->filtro, '23.60', clave: 'cobro-repetido-1')->assertCreated()->json();

        $this->assertEquals($primera, $segunda);
        $this->assertDatabaseCount('comprobantes', 1);
        $this->assertSame(1, $this->ultimo('B001'));
    }

    public function test_la_factura_exige_un_cliente_con_ruc(): void
    {
        $dni = $this->cliente('1', '00000001');
        foreach ([[], ['cliente_id' => $dni]] as $sinRuc) {
            $this->cobrar($this->filtro, '23.60', ['comprobante' => 'factura', ...$sinRuc])
                ->assertStatus(422)->assertJsonValidationErrors('cliente_id');
        }
        $empresa = $this->cliente('6', '20000002021', 'Transportes de Ejemplo S.A.C.');

        $venta = $this->cobrar($this->filtro, '23.60', ['comprobante' => 'factura', 'cliente_id' => $empresa])->assertCreated()->json('venta');

        $this->assertSame(['01', 'F001', 1], array_slice(array_values($venta['comprobante']), 0, 3));
        $this->assertDatabaseHas('comprobantes', ['cliente_documento' => '20000002021', 'cliente_nombre' => 'Transportes de Ejemplo S.A.C.']);
        $this->assertDatabaseHas('ventas', ['id' => $venta['id'], 'cliente_id' => $empresa]);
        $this->assertSame(0, $this->ultimo('B001'));
    }

    public function test_la_boleta_pide_el_comprador_solo_cuando_supera_700(): void
    {
        $justo = $this->repuesto('700');
        $mas = $this->repuesto('700.10');

        $this->cobrar($justo, '700')->assertCreated();
        $this->cobrar($mas, '700.10')->assertStatus(422)->assertJsonValidationErrors('cliente_id');
        $this->cobrar($mas, '700.10', ['cliente_id' => $this->cliente('1', '00000001', 'Ana Ejemplo')])->assertCreated();

        $this->assertDatabaseHas('comprobantes', ['numero' => 2, 'cliente_tipo_documento' => '1', 'cliente_documento' => '00000001']);
        $this->assertDatabaseCount('comprobantes', 2);
    }

    public function test_sin_datos_de_tienda_serie_o_certificado_no_se_vende(): void
    {
        $intentar = function (string $mensaje) {
            $this->assertStringContainsString($mensaje, $this->cobrar($this->filtro, '23.60')->assertStatus(422)->json('message'));
        };
        unlink($this->certificado);
        $intentar('certificado digital');
        DB::table('series_comprobante')->where('serie', 'B001')->delete();
        $intentar('serie de boleta');
        DB::table('configuracion_empresa')->delete();
        $intentar('datos de la tienda');

        $this->assertDatabaseCount('ventas', 0);
        $this->assertSame('20.000', $this->stock($this->filtro));
    }

    public function test_sin_certificado_en_pruebas_se_vende_sin_comprobante(): void
    {
        config(['negocio.sunat_certificado' => null]);

        $this->cobrar($this->filtro, '23.60')->assertCreated()->assertJsonPath('venta.comprobante', null);
        $this->cobrar($this->filtro, '23.60', ['comprobante' => 'factura'])->assertStatus(422)->assertJsonValidationErrors('comprobante');
        $this->assertDatabaseCount('comprobantes', 0);

        // En producción no se cobra nada que no se pueda emitir.
        config(['negocio.sunat_ambiente' => 'produccion']);
        $this->cobrar($this->filtro, '23.60')->assertStatus(422);
        $this->assertDatabaseCount('ventas', 1);
    }

    public function test_una_venta_con_comprobante_no_se_anula_sin_nota_de_credito(): void
    {
        $venta = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');

        $this->assertStringContainsString('nota de crédito', $this->anular($venta)->assertStatus(422)->json('message'));
        $this->assertDatabaseHas('ventas', ['id' => $venta, 'estado' => 'completada']);
    }

    public function test_una_linea_en_cero_no_se_factura(): void
    {
        $regalo = $this->repuesto('10');

        $this->envio('/api/ventas', [
            'lineas' => [$this->item($this->filtro, 1, '23.60'), $this->item($regalo, 1, '10', '10')],
            'pagos' => [$this->pago('yape', '23.60')],
        ], rol: 'admin')->assertStatus(422);

        $this->assertDatabaseCount('ventas', 0);
        $this->assertSame(0, $this->ultimo('B001'));
    }

    public function test_el_cliente_tiene_que_existir_y_el_tipo_ser_boleta_o_factura(): void
    {
        $this->cobrar($this->filtro, '23.60', ['cliente_id' => 999])->assertStatus(422)->assertJsonValidationErrors('cliente_id');
        $this->cobrar($this->filtro, '23.60', ['comprobante' => 'ticket'])->assertStatus(422)->assertJsonValidationErrors('comprobante');
    }
}
