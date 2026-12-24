<?php

namespace App\Actions\Inventario;

use App\Enums\Rol;
use App\Models\ConteoInicial;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use App\Models\Usuario;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/** Lo que hay que saber de un repuesto antes de contarlo. */
class FichaConteo
{
    public function __invoke(Repuesto $repuesto, Usuario $quien): array
    {
        $repuesto->refresh();
        $conteo = ConteoInicial::with('usuario')->find($repuesto->id);
        $sinFactura = MovimientoStock::porRegularizar()->where('repuesto_id', $repuesto->id)->sum('cantidad');

        return [
            'repuesto' => $repuesto->only(['id', 'sku', 'nombre', 'ubicacion', 'unidad_medida', 'activo']),
            'stock_actual' => $repuesto->stock_actual,
            'sin_factura' => (string) BigDecimal::of((string) $sinFactura)->toScale(3, RoundingMode::HalfUp),
            'pide_costo' => $quien->rol === Rol::Admin && BigDecimal::of($repuesto->costo_promedio)->isZero(),
            'conteo' => $conteo === null ? null : [
                'cantidad' => $conteo->cantidad,
                'usuario' => $conteo->usuario->nombre,
                'fecha' => $conteo->created_at->toIso8601String(),
            ],
        ];
    }
}
