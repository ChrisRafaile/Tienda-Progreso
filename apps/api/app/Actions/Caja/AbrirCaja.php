<?php

namespace App\Actions\Caja;

use App\Models\Auditoria;
use App\Models\SesionCaja;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/** La base admite una sola caja abierta, aunque dos la abran a la vez. */
class AbrirCaja
{
    public function __invoke(string $inicial, int $autorId): SesionCaja
    {
        try {
            return DB::transaction(function () use ($inicial, $autorId) {
                $caja = SesionCaja::create(['abierta_por' => $autorId, 'monto_inicial' => $inicial]);
                Auditoria::registrar('caja.abierta', 'sesion_caja', $caja->id, $autorId, ['monto_inicial' => $inicial]);

                return $caja->refresh();
            });
        } catch (UniqueConstraintViolationException) {
            abort(422, 'Ya hay una caja abierta.');
        }
    }
}
