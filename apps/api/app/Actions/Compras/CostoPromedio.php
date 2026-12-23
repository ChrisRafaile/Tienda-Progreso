<?php

namespace App\Actions\Compras;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/** Promedio ponderado en soles, con 4 decimales. */
class CostoPromedio
{
    /** Entran `$cantidad` unidades que costaron `$valor` en total. */
    public static function alEntrar(string $stock, string $promedio, string $cantidad, string $valor): string
    {
        $stock = BigDecimal::of($stock);
        $promedio = BigDecimal::of($promedio);

        // Sin existencias o sin costo conocido, manda el de esta compra.
        if (! $stock->isPositive() || $promedio->isZero()) {
            return (string) BigDecimal::of($valor)->dividedBy($cantidad, 4, RoundingMode::HalfUp);
        }

        return (string) $stock->multipliedBy($promedio)->plus($valor)
            ->dividedBy($stock->plus($cantidad), 4, RoundingMode::HalfUp);
    }

    /** La cuenta inversa: quita esas unidades y su valor. Si ya no tiene sentido, no cambia nada. */
    public static function alSalir(string $stock, string $promedio, string $cantidad, string $valor): string
    {
        $resto = BigDecimal::of($stock)->minus($cantidad);
        $valorResto = BigDecimal::of($stock)->multipliedBy($promedio)->minus($valor);

        if (! $resto->isPositive() || ! $valorResto->isPositive()) {
            return (string) BigDecimal::of($promedio)->toScale(4, RoundingMode::HalfUp);
        }

        return (string) $valorResto->dividedBy($resto, 4, RoundingMode::HalfUp);
    }
}
