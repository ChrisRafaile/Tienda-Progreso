<?php

namespace App\Http\Resources;

use App\Models\CompraDetalle;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una línea comprada, vista desde el repuesto.
 *
 * @mixin CompraDetalle
 */
class CostoResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $compra = $this->compra;

        return [
            'id' => $this->id,
            'compra_id' => $compra->id,
            'fecha_emision' => $compra->fecha_emision->toDateString(),
            'proveedor' => $compra->proveedor->nombre(),
            'tipo_documento' => $compra->tipo_documento,
            'serie' => $compra->serie,
            'numero' => $compra->numero,
            'cantidad' => $this->cantidad,
            'costo_soles' => (string) $this->costoSoles($compra->tipo_cambio),
        ];
    }
}
