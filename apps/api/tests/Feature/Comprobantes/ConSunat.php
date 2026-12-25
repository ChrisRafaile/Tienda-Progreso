<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use ZipArchive;

/** Una SUNAT de mentira: responde como beta, con su constancia (CDR) o con un SOAP Fault. */
trait ConSunat
{
    use ConEmision;

    private const SUNAT = 'e-beta.sunat.gob.pe/*';

    private function activarEnvio(): void
    {
        $this->activarEmision();
        config(['negocio.sunat_usuario' => 'PRUEBAS', 'negocio.sunat_clave' => 'clave-de-prueba']);
        Http::preventStrayRequests();
    }

    /** @param array<int, string> $observaciones */
    private function constancia(string $codigo = '0', string $descripcion = 'Ha sido aceptada', array $observaciones = [])
    {
        $notas = implode('', array_map(fn (string $nota) => "<cbc:Note>{$nota}</cbc:Note>", $observaciones));
        $cdr = '<?xml version="1.0" encoding="UTF-8"?><ar:ApplicationResponse '
            .'xmlns:ar="urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2" '
            .'xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" '
            .'xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">'.$notas
            .'<cac:DocumentResponse><cac:Response><cbc:ReferenceID>B001-1</cbc:ReferenceID>'
            ."<cbc:ResponseCode>{$codigo}</cbc:ResponseCode><cbc:Description>{$descripcion}</cbc:Description>"
            .'</cac:Response></cac:DocumentResponse></ar:ApplicationResponse>';

        return Http::response('<soap-env:Envelope xmlns:soap-env="http://schemas.xmlsoap.org/soap/envelope/"><soap-env:Body>'
            .'<br:sendBillResponse xmlns:br="http://service.sunat.gob.pe"><applicationResponse>'
            .base64_encode($this->zip('R-20000001016-03-B001-1.xml', $cdr))
            .'</applicationResponse></br:sendBillResponse></soap-env:Body></soap-env:Envelope>');
    }

    private function falla(string $codigo, string $mensaje = 'SUNAT no procesó el documento')
    {
        return Http::response('<soap-env:Envelope xmlns:soap-env="http://schemas.xmlsoap.org/soap/envelope/"><soap-env:Body>'
            ."<soap-env:Fault><faultcode>soap-env:Client.{$codigo}</faultcode><faultstring>{$mensaje}</faultstring>"
            .'</soap-env:Fault></soap-env:Body></soap-env:Envelope>', 500);
    }

    private function zip(string $nombre, string $contenido): string
    {
        $ruta = tempnam(sys_get_temp_dir(), 'zip');
        $zip = new ZipArchive;
        $zip->open($ruta, ZipArchive::OVERWRITE);
        $zip->addFromString($nombre, $contenido);
        $zip->close();
        $bytes = file_get_contents($ruta);
        unlink($ruta);

        return $bytes;
    }

    private function comprobante(): object
    {
        return DB::table('comprobantes')->orderByDesc('id')->first();
    }

    /** Cobra una boleta de una unidad; el primer envío sale al terminar la respuesta. */
    private function boleta(): void
    {
        $this->cobrar($this->filtro, '10')->assertCreated();
    }
}
