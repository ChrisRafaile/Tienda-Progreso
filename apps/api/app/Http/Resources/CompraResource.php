<?php

namespace App\Http\Resources;

use App\Models\Compra;
use App\Models\CompraDetalle;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Compra */
class CompraResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'proveedor' => [
                'id' => $this->proveedor->id,
                'nombre' => $this->proveedor->nombre_comercial ?? $this->proveedor->razon_social,
            ],
            ...$this->only(['tipo_documento', 'serie', 'numero']),
            'fecha_emision' => $this->fecha_emision->format('Y-m-d'),
            ...$this->only(['moneda', 'tipo_cambio', 'precios_con_igv', 'subtotal', 'igv', 'total', 'estado']),
            'lineas' => $this->whenLoaded('detalles', fn () => $this->detalles->map($this->linea(...))),
        ];
    }

    private function linea(CompraDetalle $linea): array
    {
        return [
            'id' => $linea->id,
            'repuesto' => $linea->repuesto->only(['id', 'sku', 'nombre', 'unidad_medida']),
            'cantidad' => $linea->cantidad,
            'precio_unitario' => $linea->precio_unitario ?? $linea->costo_unitario,
            'costo_unitario' => $linea->costo_unitario,
            'total' => $linea->total,
            'costo_soles' => (string) $linea->costoSoles($this->tipo_cambio),
            'precio_venta' => $linea->repuesto->precio_venta,
            'alerta' => $linea->alerta($this->tipo_cambio),
        ];
    }
}
