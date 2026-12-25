<?php

namespace App\Http\Resources;

use App\Models\Venta;
use App\Models\VentaDetalle;
use Brick\Math\BigDecimal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una venta con sus líneas y pagos. Sin costos: la ve el vendedor.
 *
 * @mixin Venta
 */
class VentaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'fecha' => $this->created_at->toIso8601String(),
            'caja_id' => $this->sesion_caja_id,
            // Solo mientras siga abierta se puede anular.
            'caja_abierta' => $this->caja->abierta(),
            'vendedor' => $this->vendedor->nombre,
            ...$this->only(['estado', 'op_gravada', 'op_exonerada', 'op_inafecta', 'igv', 'total', 'redondeo']),
            'descuento' => (string) $this->detalles->reduce(
                fn (BigDecimal $suma, VentaDetalle $d) => $suma->plus($d->descuento), BigDecimal::zero()->toScale(2),
            ),
            'anulada_en' => $this->anulada_en?->toIso8601String(),
            'anulada_motivo' => $this->anulada_motivo,
            'lineas' => $this->detalles->map(fn (VentaDetalle $d) => [
                ...$d->only(['id', 'repuesto_id', 'descripcion', 'cantidad', 'precio_unitario', 'descuento', 'total']),
                'sku' => $d->repuesto->sku,
            ]),
            'pagos' => $this->pagos->map->only(['medio', 'monto', 'referencia']),
            'comprobante' => $this->comprobante?->only(['tipo', 'serie', 'numero', 'estado_sunat']),
        ];
    }
}
