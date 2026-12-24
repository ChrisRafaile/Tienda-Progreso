<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Lo justo para reponer: sin precios ni costos. */
class BajoMinimoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'nombre' => $this->nombre,
            'marca' => $this->marca->nombre,
            'categoria' => $this->categoria?->nombre,
            'unidad_medida' => $this->unidad_medida,
            'ubicacion' => $this->ubicacion,
            'stock_actual' => $this->stock_actual,
            'stock_minimo' => $this->stock_minimo,
        ];
    }
}
