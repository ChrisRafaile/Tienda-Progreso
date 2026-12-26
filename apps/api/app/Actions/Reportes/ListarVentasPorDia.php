<?php

namespace App\Actions\Reportes;

use App\Support\Pagina;
use Carbon\CarbonImmutable;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

/**
 * Un renglón por día del periodo, el más reciente primero y también los que no tuvieron ventas. Solo
 * se suma lo de los días de la página pedida.
 */
class ListarVentasPorDia
{
    public function __invoke(Periodo $periodo, Pagina $pagina): LengthAwarePaginator
    {
        $desde = CarbonImmutable::parse($periodo->desde);
        $hasta = CarbonImmutable::parse($periodo->hasta);
        $dias = (int) $desde->diffInDays($hasta) + 1;
        $saltar = ($pagina->numero - 1) * $pagina->tamano;
        $cuantos = max(0, min($pagina->tamano, $dias - $saltar));

        $fechas = Collection::times($cuantos, fn (int $i) => $hasta->subDays($saltar + $i - 1)->toDateString());
        $filas = $fechas->isEmpty() ? $fechas : $this->filas(new Periodo($fechas->last(), $fechas->first()), $fechas);

        return new LengthAwarePaginator($filas, $dias, $pagina->tamano, $pagina->numero);
    }

    private function filas(Periodo $tramo, Collection $fechas): Collection
    {
        $vendido = $tramo->ventas()->selectRaw("{$this->dia('v.created_at')} as fecha, count(*) as cuantas, sum(v.total) as total")
            ->groupBy('fecha')->get()->keyBy('fecha');
        $devuelto = $tramo->devoluciones()->selectRaw("{$this->dia('c.emitido_en')} as fecha, sum(c.total) as total")
            ->groupBy('fecha')->pluck('total', 'fecha');

        return $fechas->map(fn (string $fecha) => [
            'fecha' => $fecha,
            ...Periodo::cifras((int) ($vendido[$fecha]->cuantas ?? 0), $vendido[$fecha]->total ?? 0, $devuelto[$fecha] ?? 0),
        ]);
    }

    private function dia(string $columna): string
    {
        return "({$columna} at time zone 'America/Lima')::date";
    }
}
