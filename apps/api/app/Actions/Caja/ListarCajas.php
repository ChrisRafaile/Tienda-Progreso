<?php

namespace App\Actions\Caja;

use App\Models\SesionCaja;
use App\Support\DiaLima;
use App\Support\Pagina;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/** Las cajas, la más reciente primero. */
class ListarCajas
{
    /** `$filtros` puede llevar los días `desde` y `hasta` de apertura, contados en Lima. */
    public function __invoke(array $filtros, Pagina $pagina): LengthAwarePaginator
    {
        $consulta = SesionCaja::with(['abridor:id,nombre', 'cerrador:id,nombre']);

        if (isset($filtros['desde'])) {
            $consulta->where('abierta_en', '>=', DiaLima::inicio($filtros['desde']));
        }
        if (isset($filtros['hasta'])) {
            $consulta->where('abierta_en', '<', DiaLima::fin($filtros['hasta']));
        }

        return $consulta->orderByDesc('abierta_en')->orderByDesc('id')->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);
    }
}
