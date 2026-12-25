<?php

namespace App\Support;

use DOMDocument;
use Greenter\Ws\Services\SunatEndpoints;
use Greenter\Ws\Services\WsClientInterface;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use SoapFault;

/**
 * El `sendBill` de SUNAT por el cliente HTTP de Laravel, en lugar del SoapClient de Greenter:
 * este verifica el certificado del servidor, corta a tiempo y se puede simular en las pruebas.
 */
class ClienteSunat implements WsClientInterface
{
    private const SOBRE = '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" '
        .'xmlns:ser="http://service.sunat.gob.pe" '
        .'xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">'
        .'<soapenv:Header><wsse:Security><wsse:UsernameToken><wsse:Username>%s</wsse:Username>'
        .'<wsse:Password>%s</wsse:Password></wsse:UsernameToken></wsse:Security></soapenv:Header>'
        .'<soapenv:Body><ser:sendBill><fileName>%s</fileName><contentFile>%s</contentFile></ser:sendBill>'
        .'</soapenv:Body></soapenv:Envelope>';

    public function __construct(private readonly string $usuario, private readonly string $clave) {}

    /**
     * @param  array{parameters: array{fileName: string, contentFile: string}}  $arguments
     *
     * @throws SoapFault
     */
    public function call($function, $arguments): object
    {
        ['fileName' => $archivo, 'contentFile' => $zip] = $arguments['parameters'];
        $url = config('negocio.sunat_ambiente') === 'produccion' ? SunatEndpoints::FE_PRODUCCION : SunatEndpoints::FE_BETA;
        $sobre = sprintf(self::SOBRE, $this->escapar($this->usuario), $this->escapar($this->clave), $archivo, base64_encode($zip));

        try {
            $respuesta = Http::connectTimeout(10)->timeout(30)->withHeaders(['SOAPAction' => "urn:{$function}"])
                ->withBody($sobre, 'text/xml; charset=utf-8')->post($url);
        } catch (ConnectionException) {
            throw new SoapFault('HTTP', 'Sin conexión con SUNAT.');
        }

        return $this->leer($respuesta);
    }

    private function leer(Response $respuesta): object
    {
        if ($respuesta->status() === 401) {
            throw new SoapFault('HTTP', 'Unauthorized');
        }
        $xml = new DOMDocument;
        if ($respuesta->body() !== '' && @$xml->loadXML($respuesta->body(), LIBXML_NONET)) {
            $campo = fn (string $nombre) => $xml->getElementsByTagName($nombre)->item(0)?->textContent;
            if ($constancia = $campo('applicationResponse')) {
                return (object) ['applicationResponse' => base64_decode($constancia)];
            }
            if ($codigo = $campo('faultcode')) {
                throw new SoapFault($codigo, (string) $campo('faultstring'));
            }
        }

        // Sin números en el texto: Greenter los tomaría por un código de SUNAT.
        throw new SoapFault('HTTP', 'SUNAT no respondió como se esperaba.');
    }

    private function escapar(string $texto): string
    {
        return htmlspecialchars($texto, ENT_XML1);
    }
}
