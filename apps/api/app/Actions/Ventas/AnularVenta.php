<?php

namespace App\Actions\Ventas;

use App\Models\Auditoria;
use App\Models\Repuesto;
use App\Models\SesionCaja;
use App\Models\Venta;
use Illuminate\Support\Facades\DB;

/** Deshace una venta de la caja abierta: la mercadería vuelve y el cobro deja de contar en el arqueo. */
class AnularVenta
{
    public function __construct(private readonly ReingresarVendido $reingresar) {}

    public function __invoke(Venta $venta, string $motivo, int $autorId): Venta
    {
        return DB::transaction(function () use ($venta, $motivo, $autorId) {
            $venta = Venta::lockForUpdate()->findOrFail($venta->id);
            abort_unless($venta->estado === 'completada', 422, 'Esa venta ya está anulada.');
            // Numerado, el comprobante no se borra: lo corrige una nota de crédito. Uno rechazado por
            // SUNAT no vale como comprobante y no tiene qué corregir.
            abort_if($venta->notas()->exists(), 422, 'Esta venta ya tiene notas de crédito: lo que falte se devuelve con otra nota.');
            $vigente = $venta->comprobante()->where('estado_sunat', '<>', 'rechazado')->exists();
            abort_if($vigente, 422, 'Esta venta ya tiene comprobante: se corrige con nota de crédito.');
            // Cerrada la caja, el arqueo ya contó este cobro.
            $abierta = SesionCaja::whereKey($venta->sesion_caja_id)->whereNull('cerrada_en')->sharedLock()->first();
            abort_unless($abierta !== null, 422, 'La caja de esa venta ya se cerró: se corrige con nota de crédito.');

            $repuestos = Repuesto::bloquearVarios($venta->detalles->pluck('repuesto_id'));
            foreach ($venta->detalles as $detalle) {
                ($this->reingresar)($detalle, $repuestos[$detalle->repuesto_id], [
                    'tipo' => 'anulacion_venta', 'cantidad' => $detalle->cantidad, 'motivo' => $motivo, 'usuario_id' => $autorId,
                ]);
            }
            $venta->update(['estado' => 'anulada', 'anulada_en' => now(), 'anulada_motivo' => $motivo]);
            Auditoria::registrar('venta.anulada', 'venta', $venta->id, $autorId, [
                'total' => $venta->total, 'motivo' => $motivo,
            ]);

            return $venta;
        });
    }
}
