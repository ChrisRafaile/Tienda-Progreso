<?php

namespace App\Actions\Inventario;

use App\Models\Auditoria;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Corrige el stock con un motivo: rotura, pérdida, hallazgo o un conteo mal hecho. */
class RegistrarAjuste
{
    public function __invoke(Repuesto $repuesto, array $datos, int $autorId): MovimientoStock
    {
        return DB::transaction(function () use ($repuesto, $datos, $autorId) {
            // Bloqueado: lo que alcanza se comprueba contra el stock que se va a mover.
            $repuesto = Repuesto::lockForUpdate()->findOrFail($repuesto->id);
            $movimiento = MovimientoStock::create([
                'repuesto_id' => $repuesto->id, 'tipo' => 'ajuste', 'motivo' => $datos['motivo'],
                'cantidad' => (string) $this->conSigno($repuesto, $datos), 'usuario_id' => $autorId,
            ])->refresh();
            Auditoria::registrar('stock.ajustado', 'repuesto', $repuesto->id, $autorId, [
                'cantidad' => $movimiento->cantidad, 'stock' => $movimiento->stock_resultante, 'motivo' => $datos['motivo'],
            ]);

            return $movimiento;
        });
    }

    private function conSigno(Repuesto $repuesto, array $datos): BigDecimal
    {
        $cantidad = BigDecimal::of($datos['cantidad']);
        if ($datos['sentido'] === 'entrada') {
            return $cantidad;
        }
        if ($cantidad->isGreaterThan($repuesto->stock_actual)) {
            // Sin los ceros de relleno: «hay 10», no «hay 10.000».
            $hay = (string) BigDecimal::of($repuesto->stock_actual)->strippedOfTrailingZeros();
            throw ValidationException::withMessages(['cantidad' => "No alcanza: en el sistema hay {$hay}."]);
        }

        return $cantidad->negated();
    }
}
