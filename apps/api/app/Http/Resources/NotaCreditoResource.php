<?php

namespace App\Http\Resources;

use App\Models\Comprobante;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Comprobante */
class NotaCreditoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            ...$this->only(['id', 'serie', 'numero', 'total', 'devolucion_medio', 'estado_sunat']),
            'fecha' => $this->emitido_en->toIso8601String(),
            'motivo' => $this->motivo_texto,
            'devolver' => $this->aDevolver(),
        ];
    }
}
