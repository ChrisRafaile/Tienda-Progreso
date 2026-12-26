<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** El XML y la constancia salen de la base o, ya archivados, del bucket privado. */
class DescargaTest extends TestCase
{
    use ConSunat, RefreshDatabase;

    private const BUCKET = 'https://proyecto.example.com/storage/v1/object/';

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEnvio();
        $this->abrir();
        $this->filtro = $this->repuesto('10');
    }

    public function test_sin_respuesta_hay_xml_y_todavia_no_constancia(): void
    {
        Http::fake([self::SUNAT => Http::response('', 503)]);
        $this->boleta();

        $xml = $this->descargar('xml')->assertOk()->assertHeader('Content-Type', 'application/xml')
            ->assertHeader('Content-Disposition', 'attachment; filename="20000001016-03-B001-1.xml"');

        $this->assertStringContainsString('<Invoice', $xml->getContent());
        $this->descargar('cdr')->assertNotFound()->assertJsonPath('message', 'SUNAT todavía no ha respondido.');
    }

    public function test_respondido_sin_almacenamiento_la_constancia_sale_de_la_base(): void
    {
        Http::fake([self::SUNAT => fn () => $this->constancia()]);
        $this->boleta();

        $cdr = $this->descargar('cdr', 'contador')->assertOk()->assertHeader('Content-Type', 'application/zip')
            ->assertHeader('Content-Disposition', 'attachment; filename="R-20000001016-03-B001-1.zip"');

        $this->assertStringStartsWith('PK', $cdr->getContent());
    }

    public function test_ya_archivados_se_piden_al_bucket_privado(): void
    {
        config(['negocio.supabase_url' => 'https://proyecto.example.com', 'negocio.supabase_clave' => 'eyJ-clave-de-prueba']);
        $falla = false;
        Http::fake([
            self::SUNAT => fn () => $this->constancia(),
            self::BUCKET.'authenticated/*' => function () use (&$falla) {
                return $falla ? Http::response('', 500) : Http::response('<Invoice>guardado</Invoice>');
            },
            self::BUCKET.'*' => Http::response([]),
        ]);
        $this->boleta();
        $ruta = $this->comprobante()->xml_path;
        $this->assertNotNull($ruta);

        $this->assertSame('<Invoice>guardado</Invoice>', $this->descargar('xml')->assertOk()->getContent());
        Http::assertSent(fn (Request $pedido) => $pedido->method() === 'GET'
            && $pedido->url() === self::BUCKET."authenticated/sunat-comprobantes/{$ruta}"
            && $pedido->header('apikey') === ['eyJ-clave-de-prueba']
            && $pedido->header('Authorization') === ['Bearer eyJ-clave-de-prueba']);

        $falla = true;
        $this->descargar('xml')->assertStatus(502);
    }

    public function test_solo_el_admin_y_el_contador_descargan(): void
    {
        Http::fake([self::SUNAT => fn () => $this->constancia()]);
        $this->boleta();

        foreach (['vendedor', 'almacenero'] as $rol) {
            $this->descargar('xml', $rol)->assertForbidden();
            $this->descargar('cdr', $rol)->assertForbidden();
        }
    }

    private function descargar(string $que, string $rol = 'admin'): TestResponse
    {
        return $this->sesionDe($rol)->getJson("/api/comprobantes/{$this->comprobante()->id}/{$que}");
    }
}
