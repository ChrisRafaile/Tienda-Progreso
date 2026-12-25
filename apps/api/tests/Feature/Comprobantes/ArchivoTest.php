<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** El XML y la constancia van al bucket privado; la base solo los guarda hasta entonces. */
class ArchivoTest extends TestCase
{
    use ConSunat, RefreshDatabase;

    private const BUCKET = 'https://proyecto.example.com/storage/v1/object/sunat-comprobantes/';

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2027-01-05 15:00:00');
        $this->activarEnvio();
        config(['negocio.supabase_url' => 'https://proyecto.example.com/', 'negocio.supabase_clave' => 'eyJ-clave-de-prueba']);
        $this->abrir();
        $this->filtro = $this->repuesto('10');
    }

    public function test_respondido_el_envio_se_suben_el_xml_la_constancia_y_el_ticket(): void
    {
        $this->responden();

        $this->boleta();

        $comprobante = $this->comprobante();
        $base = 'beta/20000001016/'.date('Y/m', strtotime($comprobante->emitido_en)).'/';
        $this->assertSame([$base.'20000001016-03-B001-1.xml', $base.'R-20000001016-03-B001-1.zip'], [$comprobante->xml_path, $comprobante->cdr_path]);
        $this->assertSame($base.'20000001016-03-B001-1.pdf', $comprobante->pdf_path);
        $this->assertNull($comprobante->xml_firmado);
        $this->assertNull($comprobante->cdr_zip);
        $subidas = Http::recorded(fn (Request $envio) => str_starts_with($envio->url(), self::BUCKET));
        $this->assertSame(['application/xml', 'application/zip', 'application/pdf'], $subidas->map(fn (array $par) => $par[0]->header('Content-Type')[0])->values()->all());
        $primera = $subidas->first()[0];
        $this->assertSame(self::BUCKET.$comprobante->xml_path, $primera->url());
        $this->assertSame(['eyJ-clave-de-prueba', 'Bearer eyJ-clave-de-prueba', 'true'], [
            $primera->header('apikey')[0], $primera->header('Authorization')[0], $primera->header('x-upsert')[0],
        ]);
        $this->assertStringContainsString('<Invoice', $primera->body());
    }

    public function test_una_clave_secreta_nueva_va_solo_como_apikey(): void
    {
        config(['negocio.supabase_clave' => 'sb_secret_de_prueba']);
        $this->responden();

        $this->boleta();

        Http::assertSent(fn (Request $envio) => str_starts_with($envio->url(), self::BUCKET)
            && $envio->header('apikey') === ['sb_secret_de_prueba'] && ! $envio->hasHeader('Authorization'));
    }

    public function test_un_rechazo_sin_constancia_archiva_solo_el_xml(): void
    {
        $this->responden(fn () => $this->falla('2335'));

        $this->boleta();

        $this->assertNotNull($this->comprobante()->xml_path);
        $this->assertNull($this->comprobante()->cdr_path);
        $this->assertNull($this->comprobante()->pdf_path);
        $this->assertNull($this->comprobante()->xml_firmado);
    }

    public function test_si_falla_la_subida_se_reintenta_sin_volver_a_enviar_a_sunat(): void
    {
        $caido = true;
        Http::fake([
            self::SUNAT => fn () => $this->constancia(),
            'proyecto.example.com/*' => function () use (&$caido) {
                return $caido ? Http::response('error', 500) : Http::response(['Key' => 'ok']);
            },
        ]);

        $this->boleta();

        $this->assertSame('aceptado', $this->comprobante()->estado_sunat);
        $this->assertNotNull($this->comprobante()->xml_firmado);
        $this->assertNull($this->comprobante()->xml_path);

        $caido = false;
        $this->artisan('comprobantes:enviar')->assertSuccessful();

        $this->assertNotNull($this->comprobante()->cdr_path);
        $this->assertNull($this->comprobante()->xml_firmado);
        $this->assertCount(1, Http::recorded(fn (Request $envio) => str_contains($envio->url(), 'sunat.gob.pe')));
    }

    private function responden(?\Closure $sunat = null): void
    {
        Http::fake([
            self::SUNAT => $sunat ?? fn () => $this->constancia(),
            'proyecto.example.com/*' => fn () => Http::response(['Key' => 'ok']),
        ]);
    }
}
