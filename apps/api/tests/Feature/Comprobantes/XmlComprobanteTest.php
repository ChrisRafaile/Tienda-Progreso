<?php

namespace Tests\Feature\Comprobantes;

use DOMDocument;
use DOMXPath;
use Greenter\XMLSecLibs\Sunat\SignedXml;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Lo que queda firmado, leído como lo leerá SUNAT. */
class XmlComprobanteTest extends TestCase
{
    use ConEmision, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // 2027-01-01 22:00 en Lima, ya día 2 en UTC.
        Carbon::setTestNow('2027-01-02T03:00:00Z');
        $this->activarEmision();
        $this->abrir();
    }

    /** @return array{string, DOMXPath} el XML guardado y cómo consultarlo */
    private function emitido(): array
    {
        $xml = DB::table('comprobantes')->value('xml_firmado');
        $documento = new DOMDocument;
        $this->assertTrue($documento->loadXML($xml));
        $rutas = new DOMXPath($documento);
        $rutas->registerNamespace('cac', 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2');
        $rutas->registerNamespace('cbc', 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2');
        $rutas->registerNamespace('ds', 'http://www.w3.org/2000/09/xmldsig#');

        return [$xml, $rutas];
    }

    private function textos(DOMXPath $rutas, string $ruta): array
    {
        return array_map(fn ($nodo) => trim($nodo->textContent), iterator_to_array($rutas->query($ruta)));
    }

    public function test_firma_el_xml_con_el_certificado_y_guarda_su_resumen(): void
    {
        $this->cobrar($this->repuesto('23.60'), '23.60')->assertCreated();
        [$xml, $rutas] = $this->emitido();

        $firma = new SignedXml;
        $firma->setCertificate(file_get_contents($this->certificado));
        $this->assertTrue($firma->verifyXml($xml));
        $this->assertSame($this->textos($rutas, '//ds:DigestValue'), [DB::table('comprobantes')->value('hash_firma')]);
    }

    public function test_dice_quien_vende_que_a_quien_y_cuanto(): void
    {
        $sku = DB::table('repuestos')->where('id', $filtro = $this->repuesto('23.60'))->value('sku');
        $this->envio('/api/ventas', ['lineas' => [$this->item($filtro, 2, '23.60')], 'pagos' => [$this->pago('yape', '47.20')]])->assertCreated();
        [, $x] = $this->emitido();
        $uno = fn (string $ruta) => $this->textos($x, $ruta)[0] ?? null;

        $this->assertSame(['B001-1', '2027-01-01', '22:00:00', '03', 'PEN'], array_map($uno, [
            '/*/cbc:ID', '/*/cbc:IssueDate', '/*/cbc:IssueTime', '/*/cbc:InvoiceTypeCode', '/*/cbc:DocumentCurrencyCode',
        ]));
        $this->assertSame('SON CUARENTA Y SIETE CON 20/100 SOLES', $uno('/*/cbc:Note'));
        $this->assertSame('20000001016', $uno('//cac:AccountingSupplierParty//cbc:ID'));
        $this->assertSame('150101', $uno('//cac:RegistrationAddress/cbc:ID'));
        $this->assertSame('00000000', $uno('//cac:AccountingCustomerParty//cbc:ID'));
        $this->assertSame('CLIENTES VARIOS', $uno('//cac:AccountingCustomerParty//cbc:RegistrationName'));
        $this->assertSame('Contado', $uno('/*/cac:PaymentTerms/cbc:PaymentMeansID'));
        $this->assertSame(['7.20', '40.00', '47.20'], [
            $uno('/*/cac:TaxTotal/cbc:TaxAmount'), $uno('//cac:LegalMonetaryTotal/cbc:LineExtensionAmount'), $uno('//cac:LegalMonetaryTotal/cbc:PayableAmount'),
        ]);
        $this->assertSame(['2', 'NIU', $sku, '40.00', '20', '23.6'], [
            $uno('//cac:InvoiceLine/cbc:InvoicedQuantity'), $uno('//cac:InvoiceLine/cbc:InvoicedQuantity/@unitCode'),
            $uno('//cac:InvoiceLine//cac:SellersItemIdentification/cbc:ID'), $uno('//cac:InvoiceLine/cbc:LineExtensionAmount'),
            $uno('//cac:InvoiceLine/cac:Price/cbc:PriceAmount'), $uno('//cac:AlternativeConditionPrice/cbc:PriceAmount'),
        ]);
    }

    public function test_separa_lo_gravado_de_lo_exonerado_y_lo_inafecto(): void
    {
        [$gravado, $exonerado, $inafecto] = [$this->repuesto('11.80'), $this->repuesto('5'), $this->repuesto('3')];
        DB::table('repuestos')->where('id', $exonerado)->update(['afectacion_igv' => '20']);
        DB::table('repuestos')->where('id', $inafecto)->update(['afectacion_igv' => '30']);

        $this->vender(
            [$this->item($gravado, 1, '11.80'), $this->item($exonerado, 1, '5'), $this->item($inafecto, 1, '3')],
            [$this->pago('plin', '19.80')],
        )->assertCreated();
        [, $x] = $this->emitido();

        $this->assertSame(['10', '20', '30'], $this->textos($x, '//cac:InvoiceLine//cbc:TaxExemptionReasonCode'));
        $this->assertSame(['10.00', '3.00', '5.00'], $this->textos($x, '/*/cac:TaxTotal/cac:TaxSubtotal/cbc:TaxableAmount'));
        $this->assertSame(['18', '0', '0'], $this->textos($x, '//cac:InvoiceLine//cbc:Percent'));
    }
}
