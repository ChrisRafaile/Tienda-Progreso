<?php

namespace App\Http\Resources;

use App\Models\Repuesto;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Lo que sale de un repuesto. El costo depende del rol.
 *
 * @mixin Repuesto
 */
class RepuestoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            ...$this->resource->only([
                'id', 'sku', 'nombre', 'descripcion', 'unidad_medida', 'ubicacion',
                'precio_venta', 'stock_actual', 'stock_minimo', 'activo',
            ]),
            'marca' => $this->marca->nombre,
            'categoria' => $this->categoria?->nombre,
            'codigos' => $this->codigos->map->only(['tipo', 'codigo'])->all(),
            'costo_promedio' => $this->when($request->user()->rol->veCosto(), fn () => $this->costo_promedio),
        ];
    }
}
