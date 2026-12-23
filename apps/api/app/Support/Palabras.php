<?php

namespace App\Support;

use Illuminate\Support\Str;

/** Búsqueda por palabras sueltas, sin distinguir tildes ni mayúsculas. */
class Palabras
{
    /** Cada palabra de lo escrito como patrón de LIKE. */
    public static function patrones(string $texto, int $max = 6): array
    {
        $palabras = preg_split('/\s+/', Str::lower(Str::ascii($texto)), flags: PREG_SPLIT_NO_EMPTY);

        return array_map(fn (string $palabra) => '%'.addcslashes($palabra, '%_\\').'%', array_slice($palabras, 0, $max));
    }

    /** Condición sobre una columna de texto; `$columna` es siempre una constante del código. */
    public static function en(string $columna): string
    {
        return "translate(lower({$columna}), 'áéíóúüñ', 'aeiouun') like ?";
    }
}
