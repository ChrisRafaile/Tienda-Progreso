<?php

namespace App\Http\Resources;

use App\Models\MovimientoStock;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin MovimientoStock */
class IngresoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'fecha' => $this->created_at,
            'cantidad' => $this->cantidad,
            'motivo' => $this->motivo,
            'usuario' => $this->usuario->nombre,
            'repuesto' => $this->repuesto->only(['id', 'sku', 'nombre', 'unidad_medida']),
        ];
    }
}
