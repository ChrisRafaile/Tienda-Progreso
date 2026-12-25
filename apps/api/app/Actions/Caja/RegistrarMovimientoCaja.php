<?php

namespace App\Actions\Caja;

use App\Models\MovimientoCaja;
use App\Models\SesionCaja;
use Illuminate\Support\Facades\DB;

/**
 * Un egreso mayor que lo que hay no se impide: rechazarlo delataría el efectivo esperado antes del
 * arqueo. Queda a la vista en el cierre.
 */
class RegistrarMovimientoCaja
{
    public function __invoke(SesionCaja $caja, array $datos, int $autorId): MovimientoCaja
    {
        return DB::transaction(function () use ($caja, $datos, $autorId) {
            // Compartido: varios anotan a la vez, pero el cierre espera a que terminen.
            $caja = SesionCaja::sharedLock()->findOrFail($caja->id);
            abort_unless($caja->abierta(), 422, 'Esa caja ya está cerrada.');

            return MovimientoCaja::create([
                'sesion_caja_id' => $caja->id, 'tipo' => $datos['tipo'], 'monto' => $datos['monto'],
                'motivo' => $datos['motivo'], 'usuario_id' => $autorId,
            ]);
        });
    }
}
