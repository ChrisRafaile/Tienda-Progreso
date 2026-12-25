<?php

namespace App\Actions\Ventas;

use App\Actions\Compras\CostoPromedio;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use App\Models\VentaDetalle;
use Brick\Math\BigDecimal;

/** Devuelve al stock mercadería vendida, por una anulación o por una nota de crédito. */
class ReingresarVendido
{
    /** @param array{tipo: string, cantidad: string, motivo: string, usuario_id: int, comprobante_id?: int} $movimiento */
    public function __invoke(VentaDetalle $detalle, Repuesto $repuesto, array $movimiento): void
    {
        $this->promediar($repuesto, $detalle, $movimiento['cantidad']);
        MovimientoStock::create([
            'repuesto_id' => $repuesto->id, 'costo_unitario' => $detalle->costo_unitario,
            'venta_detalle_id' => $detalle->id, ...$movimiento,
        ]);
    }

    /** Lo devuelto reingresa con el costo que tenía al venderse, por si llegó mercadería entretanto. */
    private function promediar(Repuesto $repuesto, VentaDetalle $detalle, string $cantidad): void
    {
        $costo = BigDecimal::of($detalle->costo_unitario);
        if ($costo->isZero()) {
            return;
        }
        // Lo que no tiene factura tampoco tiene costo: no pesa en el promedio.
        $pendiente = (string) MovimientoStock::porRegularizar()->where('repuesto_id', $repuesto->id)->sum('cantidad');
        $conCosto = BigDecimal::of($repuesto->stock_actual)->minus($pendiente === '' ? '0' : $pendiente);

        $repuesto->forceFill(['costo_promedio' => CostoPromedio::alEntrar(
            (string) $conCosto, $repuesto->costo_promedio, $cantidad, (string) $costo->multipliedBy($cantidad),
        )])->save();
    }
}
