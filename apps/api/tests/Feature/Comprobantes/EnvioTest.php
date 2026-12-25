<?php

namespace Tests\Feature\Comprobantes;

use App\Actions\Comprobantes\EnviarComprobante;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;
use ZipArchive;

class EnvioTest extends TestCase
{
    use ConSunat, RefreshDatabase;

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEnvio();
        $this->abrir();
        $this->filtro = $this->repuesto('10');
    }

    public function test_al_cobrar_se_envia_y_queda_aceptado(): void
    {
        Http::fake([self::SUNAT => fn () => $this->constancia()]);

        $this->boleta();

        $comprobante = $this->comprobante();
        $this->assertSame(['aceptado', '0', 'Ha sido aceptada', 1], [
            $comprobante->estado_sunat, $comprobante->cdr_codigo, $comprobante->cdr_descripcion, $comprobante->intentos,
        ]);
        $this->assertNotNull($comprobante->respondido_en);
        // Sin almacenamiento configurado, el XML y la constancia se quedan en la base.
        $this->assertNotNull($comprobante->xml_firmado);
        $this->assertNotNull($comprobante->cdr_zip);
        Http::assertSent(function (Request $envio) use ($comprobante) {
            $this->assertSame('https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService', $envio->url());
            $this->assertSame(['urn:sendBill'], $envio->header('SOAPAction'));
            $this->assertStringContainsString('<wsse:Username>20000001016PRUEBAS</wsse:Username>', $envio->body());
            $this->assertStringContainsString('<fileName>20000001016-03-B001-1.zip</fileName>', $envio->body());
            $this->assertSame($comprobante->xml_firmado, $this->adjunto($envio, '20000001016-03-B001-1.xml'));

            return true;
        });
    }

    public function test_una_observacion_deja_el_comprobante_observado(): void
    {
        Http::fake([self::SUNAT => fn () => $this->constancia(observaciones: ['4252 - Dato de prueba'])]);

        $this->boleta();

        $this->assertSame('observado', $this->comprobante()->estado_sunat);
        $this->assertStringContainsString('4252 - Dato de prueba', $this->comprobante()->cdr_descripcion);
    }

    /** @return array<string, array{bool, string}> */
    public static function rechazos(): array
    {
        return ['en la constancia' => [false, '2800'], 'como SOAP Fault' => [true, '2335']];
    }

    #[DataProvider('rechazos')]
    public function test_un_rechazo_queda_anotado_y_no_se_reintenta(bool $comoFalla, string $codigo): void
    {
        Http::fake([self::SUNAT => fn () => $comoFalla ? $this->falla($codigo) : $this->constancia($codigo)]);

        $this->boleta();
        $this->travel(1)->days();
        $this->artisan('comprobantes:enviar')->assertSuccessful();

        $this->assertSame(['rechazado', $codigo], [$this->comprobante()->estado_sunat, $this->comprobante()->cdr_codigo]);
        Http::assertSentCount(1);
    }

    public function test_sin_conexion_se_vende_igual_y_se_reintenta_con_el_mismo_numero(): void
    {
        $envios = 0;
        Http::fake([self::SUNAT => function () use (&$envios) {
            return ++$envios === 1 ? throw new ConnectionException('sin red') : $this->constancia();
        }]);

        $this->boleta();

        $this->assertSame(['pendiente', 1], [$this->comprobante()->estado_sunat, $this->comprobante()->intentos]);
        $this->artisan('comprobantes:enviar')->assertSuccessful();
        $this->assertSame(1, $envios, 'Todavía no toca reintentar.');

        $this->travel(10)->minutes();
        $this->artisan('comprobantes:enviar')->assertSuccessful();

        $this->assertSame(['aceptado', 1, 2], [
            $this->comprobante()->estado_sunat, $this->comprobante()->numero, $this->comprobante()->intentos,
        ]);
        $this->assertSame(1, $this->ultimo('B001'));
    }

    /** @return array<string, array{string}> */
    public static function tropiezos(): array
    {
        return ['excepción de SUNAT' => ['excepcion'], 'servidor caído' => ['caido'], 'respuesta ilegible' => ['ilegible']];
    }

    #[DataProvider('tropiezos')]
    public function test_lo_que_no_es_un_rechazo_queda_pendiente_de_reintento(string $caso): void
    {
        Http::fake([self::SUNAT => fn () => match ($caso) {
            'excepcion' => $this->falla('0109'),
            'caido' => Http::response('<html>503</html>', 503),
            'ilegible' => Http::response('mantenimiento'),
        }]);

        $this->boleta();

        $this->assertSame('pendiente', $this->comprobante()->estado_sunat);
        $this->assertNotNull($this->comprobante()->cdr_descripcion);
        $this->assertNotNull($this->comprobante()->proximo_intento_en);
        $this->assertNull($this->comprobante()->respondido_en);
    }

    public function test_si_sunat_ya_lo_tenia_queda_enviado_y_no_se_repite(): void
    {
        Http::fake([self::SUNAT => fn () => $this->falla('1033')]);

        $this->boleta();
        $this->travel(1)->days();
        $this->artisan('comprobantes:enviar')->assertSuccessful();

        $this->assertSame('enviado', $this->comprobante()->estado_sunat);
        Http::assertSentCount(1);
    }

    public function test_dos_procesos_a_la_vez_no_envian_dos_veces_el_mismo(): void
    {
        Http::fake([self::SUNAT => function () {
            // Mientras este envío espera a SUNAT, otro proceso intenta el mismo comprobante.
            app(EnviarComprobante::class)($this->comprobante()->id);

            return $this->constancia();
        }]);

        $this->boleta();

        Http::assertSentCount(1);
        $this->assertSame(1, $this->comprobante()->intentos);
    }

    public function test_sin_credenciales_no_se_envia_nada(): void
    {
        config(['negocio.sunat_clave' => null]);

        $this->boleta();
        $this->artisan('comprobantes:enviar')->assertSuccessful();

        $this->assertSame(['pendiente', 0], [$this->comprobante()->estado_sunat, $this->comprobante()->intentos]);
        Http::assertNothingSent();
    }

    public function test_un_comprobante_de_pruebas_nunca_sale_hacia_produccion(): void
    {
        config(['negocio.sunat_clave' => null]);
        $this->boleta();
        config(['negocio.sunat_clave' => 'clave-de-prueba', 'negocio.sunat_ambiente' => 'produccion']);

        $this->artisan('comprobantes:enviar')->assertSuccessful();

        Http::assertNothingSent();
    }

    public function test_los_atrasados_salen_del_mas_antiguo_al_mas_nuevo(): void
    {
        config(['negocio.sunat_clave' => null]);
        $this->boleta();
        $this->boleta();
        config(['negocio.sunat_clave' => 'clave-de-prueba']);
        Http::fake([self::SUNAT => fn () => $this->constancia()]);

        $this->artisan('comprobantes:enviar')->expectsOutputToContain('2')->assertSuccessful();

        $archivos = Http::recorded()->map(fn (array $par) => preg_replace('/.*<fileName>(.*?)<.*/s', '$1', $par[0]->body()));
        $this->assertSame(['20000001016-03-B001-1.zip', '20000001016-03-B001-2.zip'], $archivos->all());
    }

    public function test_con_el_comprobante_rechazado_la_venta_se_puede_anular(): void
    {
        Http::fake([self::SUNAT => fn () => $this->falla('2335')]);
        $this->boleta();

        $this->anular($this->comprobante()->venta_id)->assertOk();
    }

    private function adjunto(Request $envio, string $archivo): string
    {
        preg_match('/<contentFile>(.*?)<\/contentFile>/s', $envio->body(), $partes);
        $ruta = tempnam(sys_get_temp_dir(), 'zip');
        file_put_contents($ruta, base64_decode($partes[1]));
        $zip = new ZipArchive;
        $zip->open($ruta);
        $contenido = $zip->getFromName($archivo);
        $zip->close();
        unlink($ruta);

        return (string) $contenido;
    }
}
