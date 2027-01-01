<?php

namespace Tests\Feature\Comprobantes;

use App\Models\Comprobante;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** La representación impresa: un ticket de 80 mm con el QR que pide SUNAT. */
class TicketTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    /** 80 mm en puntos, la unidad del PDF. */
    private const ANCHO = 226.77;

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        // Pasada la medianoche en UTC, en Lima todavía es 25.
        $this->travelTo('2026-12-26 03:00:00');
        $this->activarEmision();
        $this->abrir();
        $this->filtro = $this->repuesto('23.60', datos: ['nombre' => 'Filtro de aceite']);
    }

    public function test_quien_cobra_imprime_el_ticket_de_la_venta_que_acaba_de_hacer(): void
    {
        $venta = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');

        $html = $this->ticket($venta)->assertOk()->json('html');

        $hash = DB::table('comprobantes')->value('hash_firma');
        foreach ([
            'Tienda de Ejemplo', 'Repuestos de Ejemplo E.I.R.L.', 'RUC 20000001016', 'Av. de Ejemplo 101',
            'BOLETA DE VENTA ELECTRÓNICA', 'B001-1', '25/12/2026 22:00', 'CLIENTES VARIOS', 'Filtro de aceite',
            'Op. gravada', '20.00', 'IGV 18%', '3.60', 'S/ 23.60', 'SON VEINTITRÉS CON 60/100 SOLES', $hash,
            'Representación impresa de la boleta de venta electrónica', 'SIN VALOR TRIBUTARIO', 'data:image/svg+xml;base64,',
        ] as $texto) {
            $this->assertStringContainsString($texto, $html);
        }
    }

    public function test_encabeza_el_logo_en_negro_y_metido_en_el_propio_ticket(): void
    {
        $venta = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');

        $html = $this->ticket($venta)->assertOk()->json('html');

        $this->assertSame(1, preg_match('/<img class="logo" src="data:image\/svg\+xml;base64,([^"]+)"/', $html, $logo));
        // Una ticketera solo tiene negro: sin colores ni fondo.
        $this->assertDoesNotMatchRegularExpression('/fill=|stroke=|<rect/', base64_decode($logo[1]));
    }

    public function test_con_rebaja_muestra_el_precio_pagado_y_avisa_que_ya_la_incluye(): void
    {
        $venta = $this->vender([$this->item($this->filtro, 2, '23.60', '4')], [$this->pago('yape', '43.20')])
            ->assertCreated()->json('venta.id');

        $html = $this->ticket($venta)->assertOk()->json('html');

        $this->assertStringContainsString('2 und × 21.60 (incluye rebaja 4.00)', $html);
        $this->assertStringContainsString('>43.20<', $html);
    }

    public function test_el_qr_lleva_los_datos_que_pide_sunat_en_su_orden(): void
    {
        $this->cobrar($this->filtro, '23.60')->assertCreated();
        $boleta = Comprobante::sole();

        $this->assertSame(
            "20000001016|03|B001|1|3.60|23.60|2026-12-25|0|00000000|{$boleta->hash_firma}",
            $boleta->textoQr('20000001016'),
        );
    }

    public function test_la_factura_muestra_al_cliente_sin_ejecutar_lo_que_escribio(): void
    {
        $empresa = $this->cliente('6', '20000002021', 'Ejemplo <script>alert(1)</script> S.A.C.');
        $venta = $this->cobrar($this->filtro, '23.60', ['comprobante' => 'factura', 'cliente_id' => $empresa])
            ->assertCreated()->json('venta.id');

        $html = $this->ticket($venta)->assertOk()->json('html');

        $this->assertStringContainsString('FACTURA ELECTRÓNICA', $html);
        $this->assertStringContainsString('RUC 20000002021', $html);
        $this->assertStringContainsString('&lt;script&gt;', $html);
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringContainsString('|6|20000002021|', Comprobante::sole()->textoQr('20000001016'));
    }

    public function test_el_pdf_es_una_sola_pagina_de_80_mm_tan_larga_como_la_venta(): void
    {
        $corta = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');
        $varios = array_map(fn (int $n) => $this->repuesto('1', datos: ['nombre' => "Repuesto número {$n} de una venta larga"]), range(1, 40));
        $larga = $this->vender(array_map(fn (int $id) => $this->item($id, 1, '1'), $varios), [$this->pago('yape', '40')])
            ->assertCreated()->json('venta.id');

        $respuesta = $this->ticket($corta, formato: 'ticket.pdf')->assertOk();
        $respuesta->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString('20000001016-03-B001-1.pdf', $respuesta->headers->get('Content-Disposition'));

        [$paginasCorta, $anchoCorta, $altoCorta] = $this->medidas($respuesta->getContent());
        [$paginasLarga, $anchoLarga, $altoLarga] = $this->medidas($this->ticket($larga, formato: 'ticket.pdf')->getContent());
        $this->assertSame([1, 1], [$paginasCorta, $paginasLarga]);
        $this->assertEqualsWithDelta(self::ANCHO, $anchoCorta, 0.01);
        $this->assertEqualsWithDelta(self::ANCHO, $anchoLarga, 0.01);
        $this->assertGreaterThan($altoCorta + 400, $altoLarga);
    }

    public function test_el_vendedor_solo_reimprime_lo_suyo_y_recien_cobrado(): void
    {
        $venta = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');

        $this->ticket($venta, $this->token($this->usuario('vendedor')))->assertForbidden();
        $this->travel(16)->minutes();
        $this->ticket($venta)->assertForbidden();
        $this->ticket($venta, formato: 'ticket.pdf')->assertForbidden();
        $this->ticket($venta, $this->token($this->persona('admin')))->assertOk();
        $this->ticket($venta, $this->token($this->persona('contador')))->assertForbidden();

        DB::table('sesiones_caja')->update(['cerrada_en' => now(), 'cerrada_por' => $this->persona('admin')->id, 'monto_esperado' => 100, 'monto_contado' => 100]);
        $this->ticket($venta)->assertOk();
        $this->ticket($venta, $this->token($this->persona('contador')))->assertOk();
    }

    public function test_sin_sesion_o_como_almacenero_no_hay_ticket(): void
    {
        $venta = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');

        $this->con(null)->getJson("/api/ventas/{$venta}/ticket")->assertUnauthorized();
        $this->ticket($venta, $this->token($this->persona('almacenero')))->assertForbidden();
    }

    public function test_una_venta_sin_comprobante_o_rechazada_no_se_imprime(): void
    {
        $rechazada = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');
        DB::table('comprobantes')->update(['estado_sunat' => 'rechazado']);
        $this->ticket($rechazada)->assertStatus(422)->assertJsonFragment(['message' => 'SUNAT rechazó este comprobante: no se imprime.']);

        config(['negocio.sunat_certificado' => null]);
        $sin = $this->cobrar($this->filtro, '23.60')->assertCreated()->json('venta.id');
        $this->ticket($sin)->assertNotFound();
    }

    /** Sin token, como el vendedor que cobró. */
    private function ticket(int $venta, ?string $token = null, string $formato = 'ticket'): TestResponse
    {
        $token ??= $this->token($this->persona('vendedor'));

        return $this->con($token)->getJson("/api/ventas/{$venta}/{$formato}");
    }

    /** @return array{int, float, float} páginas, ancho y alto en puntos */
    private function medidas(string $pdf): array
    {
        $this->assertStringStartsWith('%PDF', $pdf);
        preg_match_all('/\/MediaBox\s*\[\s*0(?:\.0+)?\s+0(?:\.0+)?\s+([\d.]+)\s+([\d.]+)/', $pdf, $hojas);

        return [preg_match_all('/\/Type\s*\/Page\b(?!s)/', $pdf), (float) $hojas[1][0], (float) $hojas[2][0]];
    }
}
