<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;

/** Arma el XML de un comprobante ya numerado, lo firma y lo guarda con él. */
class FirmarComprobante
{
    public function __construct(private readonly ArmarDocumento $armar, private readonly FirmarXml $firmar) {}

    public function __invoke(Comprobante $comprobante): void
    {
        [$xml, $resumen] = ($this->firmar)(($this->armar)($comprobante, ConfiguracionEmpresa::findOrFail(1)));
        $comprobante->fill(['xml_firmado' => $xml, 'hash_firma' => $resumen])->save();
    }
}
