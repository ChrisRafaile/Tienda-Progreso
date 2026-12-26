<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use App\Support\AlmacenSunat;

/** El XML o la constancia: de la base mientras esperan y, ya archivados, del bucket privado. */
class DescargarArchivo
{
    public function __construct(private readonly AlmacenSunat $almacen) {}

    /** `$cual`: xml o cdr. */
    public function __invoke(Comprobante $comprobante, string $cual): string
    {
        $guardado = $cual === 'xml'
            ? $comprobante->xml_firmado
            : ($comprobante->cdr_zip === null ? null : base64_decode($comprobante->cdr_zip));
        if ($guardado !== null) {
            return $guardado;
        }
        $ruta = $cual === 'xml' ? $comprobante->xml_path : $comprobante->cdr_path;
        abort_if($ruta === null, 404, match (true) {
            $cual === 'xml' => 'Ese comprobante no tiene XML.',
            $comprobante->estado_sunat === 'pendiente' => 'SUNAT todavía no ha respondido.',
            default => 'SUNAT no entregó una constancia.',
        });

        $archivado = $this->almacen->bajar($ruta);
        abort_if($archivado === null, 502, 'No se pudo traer del almacenamiento. Inténtalo de nuevo.');

        return $archivado;
    }
}
