<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** RUC: 11 dígitos, con un prefijo de SUNAT y el último calculado en módulo 11. */
class Ruc implements ValidationRule
{
    private const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || preg_match('/^\d{11}$/', $value) !== 1) {
            $fail('El RUC tiene 11 dígitos.');

            return;
        }

        if (preg_match('/^(10|15|17|20)/', $value) !== 1) {
            $fail('El RUC empieza con 10, 15, 17 o 20.');

            return;
        }

        $suma = 0;
        foreach (self::PESOS as $i => $peso) {
            $suma += $peso * (int) $value[$i];
        }
        if ((int) $value[10] !== (11 - $suma % 11) % 10) {
            $fail('Ese RUC no es válido: revisa los dígitos.');
        }
    }
}
