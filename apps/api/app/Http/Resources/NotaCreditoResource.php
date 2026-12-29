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
            ...$this->only(['id', 'serie', 'numero', 'total', 'devolucion_medio', 'estado_sunat', 'reemplaza_id']),
            'fecha' => $this->emitido_en->toIso8601String(),
            'motivo' => $this->motivo_texto,
            // Por qué la rechazó SUNAT: es lo que hay que arreglar antes de volver a emitirla.
            'rechazo' => $this->estado_sunat === 'rechazado' ? trim("{$this->cdr_codigo} · {$this->cdr_descripcion}", ' ·') : null,
            'devolver' => $this->aDevolver(),
        ];
    }
}
