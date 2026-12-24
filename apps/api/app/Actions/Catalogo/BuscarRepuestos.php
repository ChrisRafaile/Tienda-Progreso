<?php

namespace App\Actions\Catalogo;

use App\Models\Repuesto;
use App\Models\RepuestoCodigo;
use App\Support\Pagina;
use App\Support\Palabras;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/** Por palabras del nombre o la marca (sin tildes), o por SKU y códigos (sin guiones). */
class BuscarRepuestos
{
    private const SKU_NORMALIZADO = "regexp_replace(upper(sku), '[^A-Z0-9]', '', 'g')";

    /** `$auto` lleva lo que se sepa de auto_marca, auto_modelo, auto_motor y anio. */
    public function __invoke(string $texto, bool $inactivos, Pagina $pagina, array $auto = []): LengthAwarePaginator
    {
        $consulta = Repuesto::with(['marca', 'categoria', 'codigos']);

        if (! $inactivos) {
            $consulta->where('activo', true);
        }
        if ($texto !== '') {
            $this->filtrar($consulta, $texto);
        }
        if ($auto = array_filter($auto)) {
            $consulta->whereHas('vehiculos', fn (Builder $vehiculo) => $this->queSeaDe($vehiculo, $auto));
        }

        return $consulta->orderBy('nombre')->orderBy('id')->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);
    }

    /** Deja en la consulta solo lo que coincide; lo que coincide exacto, primero. */
    public function filtrar(Builder $consulta, string $texto): void
    {
        $palabras = Palabras::patrones($texto);
        $codigo = RepuestoCodigo::normalizar($texto);

        $consulta->where(function (Builder $alguna) use ($palabras, $codigo) {
            $alguna->where(fn (Builder $todas) => $this->conTodas($todas, $palabras));

            if ($codigo !== '') {
                $alguna->orWhereRaw(self::SKU_NORMALIZADO.' like ?', ["{$codigo}%"])
                    ->orWhereHas('codigos', fn (Builder $c) => $c->where('codigo_normalizado', 'like', "{$codigo}%"));
            }
        });

        if ($codigo !== '') {
            $this->exactosPrimero($consulta, $codigo);
        }
    }

    private function conTodas(Builder $consulta, array $palabras): void
    {
        if ($palabras === []) {
            $consulta->whereRaw('false');
        }
        foreach ($palabras as $patron) {
            $consulta->where(fn (Builder $una) => $una->whereRaw(Palabras::en('nombre'), [$patron])
                ->orWhereHas('marca', fn (Builder $m) => $m->whereRaw(Palabras::en('nombre'), [$patron])));
        }
    }

    private function queSeaDe(Builder $vehiculo, array $auto): void
    {
        foreach (['auto_marca' => 'marca', 'auto_modelo' => 'modelo'] as $campo => $columna) {
            if (isset($auto[$campo])) {
                $vehiculo->whereRaw("lower(vehiculos.{$columna}) = ?", [Str::lower($auto[$campo])]);
            }
        }
        if (isset($auto['anio'])) {
            $vehiculo->where('anio_desde', '<=', $auto['anio'])
                ->where(fn (Builder $q) => $q->whereNull('anio_hasta')->orWhere('anio_hasta', '>=', $auto['anio']));
        }
        if (isset($auto['auto_motor'])) {
            // El motor es texto libre («1.3L / 1.5L»); vacío vale para cualquiera.
            $patron = '%'.addcslashes($auto['auto_motor'], '%_\\').'%';
            $vehiculo->where(fn (Builder $q) => $q->where('motor', '')->orWhere('motor', 'ilike', $patron));
        }
    }

    /** Lo que lee la pistola de códigos tiene que salir arriba. */
    private function exactosPrimero(Builder $consulta, string $codigo): void
    {
        $consulta->orderByRaw(
            'case when '.self::SKU_NORMALIZADO.' = ? or exists (select 1 from repuesto_codigos c '
            .'where c.repuesto_id = repuestos.id and c.codigo_normalizado = ?) then 0 else 1 end',
            [$codigo, $codigo],
        );
    }
}
