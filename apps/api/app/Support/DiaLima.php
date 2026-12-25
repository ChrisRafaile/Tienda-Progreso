<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/** Un día de la tienda («2026-03-09») como tramo de instantes: las fechas se guardan en UTC. */
final class DiaLima
{
    public static function inicio(string $dia): string
    {
        return self::de($dia)->toIso8601String();
    }

    /** El primer instante del día siguiente: se compara con «menor que». */
    public static function fin(string $dia): string
    {
        return self::de($dia)->addDay()->toIso8601String();
    }

    private static function de(string $dia): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $dia, 'America/Lima');
    }
}
