<?php

namespace App\Actions\Catalogo;

use App\Models\Repuesto;
use App\Models\RepuestoCodigo;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/** Por palabras del nombre o la marca (sin tildes), o por SKU y códigos (sin guiones). */
class BuscarRepuestos
{
    private const POR_PAGINA = 25;

    private const SIN_TILDES = "translate(lower(nombre), 'áéíóúüñ', 'aeiouun') like ?";

    private const SKU_NORMALIZADO = "regexp_replace(upper(sku), '[^A-Z0-9]', '', 'g')";

    public function __invoke(string $texto, bool $inactivos, int $pagina): LengthAwarePaginator
    {
        $consulta = Repuesto::with(['marca', 'categoria', 'codigos']);

        if (! $inactivos) {
            $consulta->where('activo', true);
        }
        if ($texto !== '') {
            $this->filtrar($consulta, $texto);
        }

        return $consulta->orderBy('nombre')->orderBy('id')->paginate(self::POR_PAGINA, ['*'], 'pagina', $pagina);
    }

    private function filtrar(Builder $consulta, string $texto): void
    {
        $palabras = preg_split('/\s+/', Str::lower(Str::ascii($texto)), flags: PREG_SPLIT_NO_EMPTY);
        $codigo = RepuestoCodigo::normalizar($texto);

        $consulta->where(function (Builder $alguna) use ($palabras, $codigo) {
            $alguna->where(fn (Builder $todas) => $this->conTodas($todas, array_slice($palabras, 0, 6)));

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
        foreach ($palabras as $palabra) {
            $patron = '%'.addcslashes($palabra, '%_\\').'%';

            $consulta->where(fn (Builder $una) => $una->whereRaw(self::SIN_TILDES, [$patron])
                ->orWhereHas('marca', fn (Builder $m) => $m->whereRaw(self::SIN_TILDES, [$patron])));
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
