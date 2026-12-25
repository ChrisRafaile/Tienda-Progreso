<?php

namespace App\Actions\Comprobantes;

use DOMDocument;
use Greenter\Model\Sale\Invoice;
use Greenter\Model\Sale\Note;
use Greenter\Xml\Builder\InvoiceBuilder;
use Greenter\Xml\Builder\NoteBuilder;
use Greenter\XMLSecLibs\Sunat\SignedXml;

/** El XML UBL 2.1 firmado con el certificado de la tienda. No habla con SUNAT. */
class FirmarXml
{
    private const FIRMA = 'http://www.w3.org/2000/09/xmldsig#';

    /** @return array{string, string} el XML y el resumen (DigestValue) que va en el QR */
    public function __invoke(Invoice|Note $documento): array
    {
        $firma = new SignedXml;
        $firma->setCertificate($this->certificado());
        $constructor = $documento instanceof Note ? new NoteBuilder : new InvoiceBuilder;
        $xml = $firma->signXml($constructor->build($documento));

        $leido = new DOMDocument;
        $leido->loadXML($xml);

        return [$xml, $leido->getElementsByTagNameNS(self::FIRMA, 'DigestValue')->item(0)->textContent];
    }

    /** Un PEM con la clave privada (sin contraseña) y el certificado. Solo vive fuera del repositorio. */
    private function certificado(): string
    {
        $ruta = (string) config('negocio.sunat_certificado');
        $pem = is_file($ruta) && is_readable($ruta) ? file_get_contents($ruta) : '';
        abort_unless(str_contains($pem, 'PRIVATE KEY'), 422, 'El certificado digital no está disponible: avisa al administrador.');

        return $pem;
    }
}
