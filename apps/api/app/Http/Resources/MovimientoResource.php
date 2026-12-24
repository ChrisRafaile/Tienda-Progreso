<?php

namespace App\Http\Resources;

use App\Models\MovimientoStock;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una línea del kardex. Sin costos: no hacen falta para seguir las unidades.
 *
 * @mixin MovimientoStock
 */
class MovimientoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $compra = $this->compraDetalle?->compra;

        return [
            'id' => $this->id,
            'fecha' => $this->created_at,
            ...$this->only(['tipo', 'cantidad', 'stock_resultante', 'motivo']),
            'usuario' => $this->usuario->nombre,
            'documento' => $compra === null ? null : [
                'compra_id' => $compra->id,
                ...$compra->only(['tipo_documento', 'serie', 'numero']),
                'proveedor' => $compra->proveedor->nombre(),
            ],
        ];
    }
}
