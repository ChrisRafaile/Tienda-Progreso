<?php

namespace App\Actions\Caja;

use App\Models\Auditoria;
use App\Models\SesionCaja;
use Illuminate\Support\Facades\DB;

/** El arqueo: lo contado contra lo que debía haber. No se puede reabrir. */
class CerrarCaja
{
    public function __construct(private readonly TotalesCaja $totales) {}

    public function __invoke(SesionCaja $caja, string $contado, ?string $observacion, int $autorId): SesionCaja
    {
        return DB::transaction(function () use ($caja, $contado, $observacion, $autorId) {
            // Bloqueada: espera a las ventas y movimientos en curso antes de sumar.
            $caja = SesionCaja::lockForUpdate()->findOrFail($caja->id);
            abort_unless($caja->abierta(), 422, 'Esa caja ya está cerrada.');

            $caja->forceFill([
                'cerrada_en' => now(), 'cerrada_por' => $autorId, 'observacion' => $observacion,
                'monto_esperado' => $this->totales->esperado($caja), 'monto_contado' => $contado,
            ])->save();
            $caja->refresh();
            Auditoria::registrar('caja.cerrada', 'sesion_caja', $caja->id, $autorId, [
                'esperado' => $caja->monto_esperado, 'contado' => $caja->monto_contado, 'diferencia' => $caja->diferencia,
            ]);

            return $caja;
        });
    }
}
