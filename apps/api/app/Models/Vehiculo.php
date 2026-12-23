<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Marca, modelo, motor y años. `anio_hasta` nulo: sigue vigente. `motor` vacío: cualquiera. */
class Vehiculo extends Model
{
    public const ORDEN = 'lower(marca), lower(modelo), anio_desde, lower(motor), id';

    public $timestamps = false;

    protected $table = 'vehiculos';

    protected function casts(): array
    {
        return ['anio_desde' => 'integer', 'anio_hasta' => 'integer'];
    }

    /** El mismo auto escrito con otras mayúsculas es el mismo vehículo. */
    public static function igualOCrear(array $datos): static
    {
        $datos['marca'] = static::comoSeEscribio('marca', $datos['marca']);
        $datos['modelo'] = static::comoSeEscribio('modelo', $datos['modelo'], ['marca' => $datos['marca']]);
        $datos['motor'] ??= '';
        $datos['anio_hasta'] ??= null;

        // El índice único decide: dos altas a la vez no lo duplican.
        DB::table('vehiculos')->insertOrIgnore($datos);

        return static::whereRaw('lower(marca) = ? and lower(modelo) = ? and lower(motor) = ?', [
            Str::lower($datos['marca']), Str::lower($datos['modelo']), Str::lower($datos['motor']),
        ])->where('anio_desde', $datos['anio_desde'])
            ->whereRaw('coalesce(anio_hasta, 0) = ?', [$datos['anio_hasta'] ?? 0])
            ->firstOrFail();
    }

    /** Si la marca o el modelo ya existen, se respeta su escritura: así no salen dos veces. */
    private static function comoSeEscribio(string $columna, string $valor, array $donde = []): string
    {
        return static::where($donde)->whereRaw("lower({$columna}) = ?", [Str::lower($valor)])->orderBy('id')->value($columna)
            ?? $valor;
    }
}
