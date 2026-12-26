<?php

namespace App\Actions\Reportes;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/** De las sumas de unas líneas a lo que se muestra. Sin nada con costo conocido no hay margen. */
final class Margen
{
    public static function de(object $sumas): array
    {
        $conCosto = BigDecimal::of($sumas->venta_con_costo)->toScale(2, RoundingMode::HalfUp);
        $costo = BigDecimal::of($sumas->costo)->toScale(2, RoundingMode::HalfUp);
        $margen = $conCosto->isZero() && $costo->isZero() ? null : $conCosto->minus($costo);

        return [
            'venta' => Periodo::soles($sumas->venta),
            'venta_con_costo' => (string) $conCosto,
            'costo' => (string) $costo,
            'margen' => $margen === null ? null : (string) $margen,
            // Sobre lo vendido, no sobre el costo.
            'porcentaje' => $margen === null || ! $conCosto->isPositive() ? null
                : (string) $margen->multipliedBy(100)->dividedBy($conCosto, 1, RoundingMode::HalfUp),
            'sin_costo' => Periodo::soles($sumas->sin_costo),
        ];
    }
}
