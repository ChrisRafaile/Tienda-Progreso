<?php

namespace App\Actions\Ventas;

use App\Actions\Compras\CostoPromedio;
use App\Models\Auditoria;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use App\Models\SesionCaja;
use App\Models\Venta;
use App\Models\VentaDetalle;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;

/** Deshace una venta de la caja abierta: la mercadería vuelve y el cobro deja de contar en el arqueo. */
class AnularVenta
{
    public function __invoke(Venta $venta, string $motivo, int $autorId): Venta
    {
        return DB::transaction(function () use ($venta, $motivo, $autorId) {
            $venta = Venta::lockForUpdate()->findOrFail($venta->id);
            abort_unless($venta->estado === 'completada', 422, 'Esa venta ya está anulada.');
            // Numerado, el comprobante no se borra: lo corrige una nota de crédito. Uno rechazado por
            // SUNAT no vale como comprobante y no tiene qué corregir.
            $vigente = $venta->comprobante()->where('estado_sunat', '<>', 'rechazado')->exists();
            abort_if($vigente, 422, 'Esta venta ya tiene comprobante: se corrige con nota de crédito.');
            // Cerrada la caja, el arqueo ya contó este cobro.
            $abierta = SesionCaja::whereKey($venta->sesion_caja_id)->whereNull('cerrada_en')->sharedLock()->first();
            abort_unless($abierta !== null, 422, 'La caja de esa venta ya se cerró: se corrige con nota de crédito.');

            $repuestos = Repuesto::bloquearVarios($venta->detalles->pluck('repuesto_id'));
            foreach ($venta->detalles as $detalle) {
                $this->devolver($detalle, $repuestos[$detalle->repuesto_id], $motivo, $autorId);
            }
            $venta->update(['estado' => 'anulada', 'anulada_en' => now(), 'anulada_motivo' => $motivo]);
            Auditoria::registrar('venta.anulada', 'venta', $venta->id, $autorId, [
                'total' => $venta->total, 'motivo' => $motivo,
            ]);

            return $venta;
        });
    }

    private function devolver(VentaDetalle $detalle, Repuesto $repuesto, string $motivo, int $autorId): void
    {
        $this->promediar($repuesto, $detalle);
        MovimientoStock::create([
            'repuesto_id' => $repuesto->id, 'tipo' => 'anulacion_venta', 'cantidad' => $detalle->cantidad,
            'costo_unitario' => $detalle->costo_unitario, 'venta_detalle_id' => $detalle->id,
            'motivo' => $motivo, 'usuario_id' => $autorId,
        ]);
    }

    /** Lo devuelto reingresa con el costo que tenía al venderse, por si llegó mercadería entretanto. */
    private function promediar(Repuesto $repuesto, VentaDetalle $detalle): void
    {
        $costo = BigDecimal::of($detalle->costo_unitario);
        if ($costo->isZero()) {
            return;
        }
        // Lo que no tiene factura tampoco tiene costo: no pesa en el promedio.
        $pendiente = (string) MovimientoStock::porRegularizar()->where('repuesto_id', $repuesto->id)->sum('cantidad');
        $conCosto = BigDecimal::of($repuesto->stock_actual)->minus($pendiente === '' ? '0' : $pendiente);

        $repuesto->forceFill(['costo_promedio' => CostoPromedio::alEntrar(
            (string) $conCosto, $repuesto->costo_promedio, $detalle->cantidad,
            (string) $costo->multipliedBy($detalle->cantidad),
        )])->save();
    }
}
