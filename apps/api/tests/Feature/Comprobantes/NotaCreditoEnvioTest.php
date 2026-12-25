<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** La nota viaja por la misma cola, pero nunca antes que el comprobante que corrige. */
class NotaCreditoEnvioTest extends TestCase
{
    use ConSunat, RefreshDatabase;

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEnvio();
        DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => '07', 'serie' => 'BC01']);
        $this->abrir();
        $this->filtro = $this->repuesto('10');
    }

    public function test_con_la_boleta_aceptada_la_nota_sale_al_emitirla(): void
    {
        Http::fake([self::SUNAT => fn () => $this->constancia()]);
        $this->boleta();

        $this->nota();

        $this->assertSame(['07', 'aceptado'], [$this->comprobante()->tipo, $this->comprobante()->estado_sunat]);
        Http::assertSent(fn (Request $envio) => str_contains($envio->body(), '<fileName>20000001016-07-BC01-1.zip</fileName>'));
    }

    public function test_espera_a_que_sunat_tenga_la_boleta(): void
    {
        $caida = true;
        Http::fake([self::SUNAT => function () use (&$caida) {
            return $caida ? Http::response('', 503) : $this->constancia();
        }]);
        $this->boleta();

        $this->nota();

        $this->assertSame(['pendiente', 0], [$this->comprobante()->estado_sunat, $this->comprobante()->intentos]);
        Http::assertSentCount(1);
        // La boleta aún no toca reintentarla y la nota la espera: no hay por qué despertar a la API.
        $this->assertFalse((bool) DB::scalar('select progreso.hay_comprobantes_por_atender()'));

        $caida = false;
        $this->travel(6)->minutes();
        DB::table('comprobantes')->where('tipo', '03')->update(['proximo_intento_en' => null]);
        $this->artisan('comprobantes:enviar');
        $this->assertTrue((bool) DB::scalar('select progreso.hay_comprobantes_por_atender()'));
        $this->artisan('comprobantes:enviar');

        $this->assertSame(['aceptado', 'aceptado'], DB::table('comprobantes')->orderBy('id')->pluck('estado_sunat')->all());
    }

    private function nota(): void
    {
        $venta = DB::table('ventas')->value('id');
        $linea = DB::table('venta_detalles')->value('id');
        $this->envio("/api/ventas/{$venta}/notas-credito", [
            'lineas' => [['venta_detalle_id' => $linea, 'cantidad' => 1]], 'motivo' => 'No debió cobrarse',
        ], rol: 'admin')->assertCreated();
    }
}
