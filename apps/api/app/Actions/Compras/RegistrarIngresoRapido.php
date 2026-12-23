<?php

namespace App\Actions\Compras;

use App\Models\MovimientoStock;
use App\Models\Repuesto;
use Illuminate\Support\Facades\DB;

/** Mercadería que llegó y todavía no tiene factura: el stock sube al instante. */
class RegistrarIngresoRapido
{
    public function __invoke(Repuesto $repuesto, array $datos, int $autorId): MovimientoStock
    {
        return DB::transaction(function () use ($repuesto, $datos, $autorId) {
            // Bloqueado: una baja no puede colarse entre la comprobación y el ingreso.
            $repuesto = Repuesto::lockForUpdate()->findOrFail($repuesto->id);
            abort_unless($repuesto->activo, 422, 'El repuesto está dado de baja: reactívalo antes de ingresar stock.');

            return MovimientoStock::create([
                ...$datos,
                'repuesto_id' => $repuesto->id,
                'tipo' => 'ingreso_rapido',
                'usuario_id' => $autorId,
            ])->refresh();
        });
    }
}
