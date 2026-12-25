<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Una fila del historial. Lo del arqueo es nulo mientras la caja sigue abierta. */
class CajaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'abierta_en' => $this->abierta_en->toIso8601String(),
            'abierta_por' => $this->abridor->nombre,
            'cerrada_en' => $this->cerrada_en?->toIso8601String(),
            'cerrada_por' => $this->cerrador?->nombre,
            'monto_inicial' => $this->monto_inicial,
            'monto_esperado' => $this->monto_esperado,
            'monto_contado' => $this->monto_contado,
            'diferencia' => $this->diferencia,
            'observacion' => $this->observacion,
        ];
    }
}
