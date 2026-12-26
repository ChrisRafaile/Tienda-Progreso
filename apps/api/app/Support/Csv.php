<?php

namespace App\Support;

/** Lo que hace falta para que Excel abra un CSV sin estropearlo ni ejecutar nada. */
final class Csv
{
    /** La marca de orden de bytes: sin ella Excel lee mal las tildes. */
    public const BOM = "\xEF\xBB\xBF";

    /** Un texto que empieza así, Excel lo toma por fórmula: el apóstrofo lo deja como texto. */
    public static function texto(?string $valor): string
    {
        $valor ??= '';

        return $valor !== '' && str_contains("=+-@\t\r\n", $valor[0]) ? "'{$valor}" : $valor;
    }

    /** Un DNI que empieza en 0 perdería el cero: se le pide a Excel que lo deje tal cual. */
    public static function documento(?string $numero): string
    {
        return preg_match('/^0\d+$/D', $numero ?? '') ? "=\"{$numero}\"" : self::texto($numero);
    }

    /** @param resource $salida */
    public static function linea($salida, array $celdas): void
    {
        fputcsv($salida, $celdas, ',', '"', '', "\r\n");
    }
}
