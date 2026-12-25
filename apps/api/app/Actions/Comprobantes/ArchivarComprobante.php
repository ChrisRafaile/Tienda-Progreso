<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use App\Support\AlmacenSunat;

/** Con la respuesta de SUNAT, pasa el XML y la constancia de la base al bucket privado. */
class ArchivarComprobante
{
    public function __construct(private readonly AlmacenSunat $almacen) {}

    public function __invoke(int $id): void
    {
        if (! $this->almacen->configurado() || ! $comprobante = Comprobante::respondidos()->find($id)) {
            return;
        }
        $ruc = ConfiguracionEmpresa::firstOrFail()->ruc;
        $mes = $comprobante->emitido_en->timezone(config('negocio.zona_horaria'))->format('Y/m');
        $carpeta = "{$comprobante->ambiente}/{$ruc}/{$mes}/";
        $nombre = $comprobante->nombreArchivo($ruc);
        $xml = "{$carpeta}{$nombre}.xml";
        $constancia = $comprobante->cdr_zip === null ? null : "{$carpeta}R-{$nombre}.zip";

        if (! $this->almacen->subir($xml, $comprobante->xml_firmado, 'application/xml')) {
            return;
        }
        if ($constancia !== null && ! $this->almacen->subir($constancia, base64_decode($comprobante->cdr_zip), 'application/zip')) {
            return;
        }
        $comprobante->update(['xml_path' => $xml, 'cdr_path' => $constancia, 'xml_firmado' => null, 'cdr_zip' => null]);
    }
}
