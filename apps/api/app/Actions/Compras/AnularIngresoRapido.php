<?php

namespace App\Actions\Compras;

use App\Models\Auditoria;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use Illuminate\Support\Facades\DB;

/** Deshace un ingreso rápido completo que todavía no tiene factura. */
class AnularIngresoRapido
{
    public function __invoke(MovimientoStock $ingreso, string $motivo, int $autorId): MovimientoStock
    {
        return DB::transaction(function () use ($ingreso, $motivo, $autorId) {
            // Bloqueado: el stock que se comprueba es el mismo del que se descuenta.
            $repuesto = Repuesto::lockForUpdate()->findOrFail($ingreso->repuesto_id);
            $this->exigirPosible($repuesto, $ingreso);

            $anulacion = MovimientoStock::create([
                'repuesto_id' => $repuesto->id,
                'tipo' => 'anulacion_ingreso',
                'cantidad' => "-{$ingreso->cantidad}",
                'motivo' => $motivo,
                'regulariza_id' => $ingreso->id,
                'usuario_id' => $autorId,
            ])->refresh();
            Auditoria::registrar('ingreso.anulado', 'movimiento_stock', $ingreso->id, $autorId, [
                'repuesto_id' => $repuesto->id,
                'cantidad' => $ingreso->cantidad,
                'motivo' => $motivo,
            ]);

            return $anulacion;
        });
    }

    private function exigirPosible(Repuesto $repuesto, MovimientoStock $ingreso): void
    {
        abort_unless(
            MovimientoStock::porRegularizar()->whereKey($ingreso->id)->exists(),
            422, 'Ese ingreso ya no está pendiente: se anuló o ya tiene factura.',
        );

        $sinCeros = fn (string $valor) => rtrim(rtrim($valor, '0'), '.');
        // Compara la base, con decimales exactos.
        abort_unless(
            Repuesto::whereKey($repuesto->id)->where('stock_actual', '>=', $ingreso->cantidad)->exists(),
            422, "No se puede anular: quedan {$sinCeros($repuesto->stock_actual)} en stock y el ingreso fue de "
                ."{$sinCeros($ingreso->cantidad)}. Parte de esa mercadería ya salió.",
        );
    }
}
