<?php

namespace App\Actions\Inventario;

use App\Models\Auditoria;
use App\Models\ConteoInicial;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;

/** Lo que hay en el anaquel manda: al kardex entra la diferencia con lo que decía el sistema. */
class RegistrarConteo
{
    public function __invoke(Repuesto $repuesto, string $cantidad, ?string $costo, int $autorId): void
    {
        DB::transaction(function () use ($repuesto, $cantidad, $costo, $autorId) {
            // Bloqueado: la diferencia se calcula contra el stock que se va a mover.
            $repuesto = Repuesto::lockForUpdate()->findOrFail($repuesto->id);
            $this->exigirPosible($repuesto, $costo);

            $previo = $repuesto->stock_actual;
            ConteoInicial::create([
                'repuesto_id' => $repuesto->id, 'cantidad' => $cantidad, 'stock_previo' => $previo, 'usuario_id' => $autorId,
            ]);
            $this->mover($repuesto, BigDecimal::of($cantidad)->minus($previo), $costo, $autorId);
            if ($costo !== null) {
                $repuesto->forceFill(['costo_promedio' => $costo])->save();
            }
            Auditoria::registrar('conteo.registrado', 'repuesto', $repuesto->id, $autorId, [
                'cantidad' => $cantidad, 'stock_previo' => $previo, 'costo_unitario' => $costo,
            ]);
        });
    }

    private function exigirPosible(Repuesto $repuesto, ?string $costo): void
    {
        abort_unless($repuesto->activo, 422, 'El repuesto está dado de baja: reactívalo antes de contarlo.');
        abort_if(
            ConteoInicial::whereKey($repuesto->id)->exists(),
            422, 'Este repuesto ya se contó: corregirlo es un ajuste de stock.',
        );
        abort_if(
            $costo !== null && ! BigDecimal::of($repuesto->costo_promedio)->isZero(),
            422, 'Este repuesto ya tiene el costo de una compra.',
        );
    }

    private function mover(Repuesto $repuesto, BigDecimal $diferencia, ?string $costo, int $autorId): void
    {
        if ($diferencia->isZero()) {
            return;
        }

        MovimientoStock::create([
            'repuesto_id' => $repuesto->id, 'tipo' => 'saldo_inicial', 'cantidad' => (string) $diferencia,
            'costo_unitario' => $costo, 'usuario_id' => $autorId,
        ]);
    }
}
