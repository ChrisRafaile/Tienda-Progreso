<?php

namespace App\Actions\Tienda;

/** Las series que usa la tienda: una por cada comprobante que emite. */
final class Casilleros
{
    /** Casillero => [tipo de comprobante (catálogo 01), cómo empieza su serie]. */
    public const TODOS = [
        'factura' => ['01', 'F'],
        'boleta' => ['03', 'B'],
        'nc_factura' => ['07', 'FC'],
        'nc_boleta' => ['07', 'BC'],
    ];

    public static function de(string $tipo, string $serie): ?string
    {
        foreach (self::TODOS as $casillero => [$suTipo, $prefijo]) {
            if ($suTipo === $tipo && str_starts_with($serie, $prefijo)) {
                return $casillero;
            }
        }

        return null;
    }
}
