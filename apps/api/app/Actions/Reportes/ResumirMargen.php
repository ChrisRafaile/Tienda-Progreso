<?php

namespace App\Actions\Reportes;

/** El margen del periodo, con los mismos filtros que la lista. */
class ResumirMargen
{
    public function __construct(private readonly LineasVendidas $lineas) {}

    public function __invoke(Periodo $periodo, array $filtros): array
    {
        $sumas = ($this->lineas)($periodo, $filtros)->selectRaw(LineasVendidas::sumas())->first();

        return ['desde' => $periodo->desde, 'hasta' => $periodo->hasta, ...Margen::de($sumas)];
    }
}
