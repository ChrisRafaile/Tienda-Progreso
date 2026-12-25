<?php

namespace App\Actions\Ventas;

use App\Models\Usuario;
use App\Models\Venta;
use App\Support\DiaLima;
use App\Support\Pagina;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

/** Las ventas que `$autor` puede ver, la más reciente primero. */
class BuscarVentas
{
    /** `$filtros` puede llevar `desde` y `hasta` (días de Lima), `estado`, `medio`, `vendedor` y `caja`. */
    public function __invoke(array $filtros, Pagina $pagina, Usuario $autor): LengthAwarePaginator
    {
        $consulta = Venta::with(['vendedor:id,nombre', 'pagos:id,venta_id,medio'])->withExists('notas')->visiblesPara($autor);
        $this->filtrar($consulta, $filtros);

        return $consulta->orderByDesc('created_at')->orderByDesc('id')
            ->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);
    }

    private function filtrar(Builder $consulta, array $filtros): void
    {
        $consulta
            ->when($filtros['desde'] ?? null, fn (Builder $q, $dia) => $q->where('created_at', '>=', DiaLima::inicio($dia)))
            ->when($filtros['hasta'] ?? null, fn (Builder $q, $dia) => $q->where('created_at', '<', DiaLima::fin($dia)))
            ->when($filtros['estado'] ?? null, fn (Builder $q, $estado) => $q->where('estado', $estado))
            ->when($filtros['vendedor'] ?? null, fn (Builder $q, $id) => $q->where('vendedor_id', $id))
            ->when($filtros['caja'] ?? null, fn (Builder $q, $id) => $q->where('sesion_caja_id', $id))
            ->when($filtros['medio'] ?? null, fn (Builder $q, $medio) => $q->whereHas(
                'pagos', fn (Builder $pago) => $pago->where('medio', $medio),
            ));
    }
}
