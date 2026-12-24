<?php

namespace App\Actions\Inventario;

use App\Actions\Catalogo\BuscarRepuestos;
use App\Models\Repuesto;
use App\Support\Pagina;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/** Lo que hay que reponer: activos con mínimo puesto y stock en él o debajo. */
class ListarBajoMinimo
{
    public function __construct(private readonly BuscarRepuestos $buscar) {}

    /** `$filtros` puede llevar q, categoria y anaquel. */
    public function __invoke(array $filtros, Pagina $pagina): array
    {
        $consulta = Repuesto::query()->bajoMinimo();
        $this->filtrar($consulta, $filtros);

        $agotados = $consulta->clone()->where('stock_actual', 0)->count();
        // Lo agotado sale primero; luego, lo más lejos de su mínimo.
        $filas = $consulta->with(['marca', 'categoria'])
            ->orderByRaw('stock_actual / stock_minimo')->orderBy('nombre')->orderBy('id')
            ->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);

        return ['filas' => $filas, 'agotados' => $agotados];
    }

    private function filtrar(Builder $consulta, array $filtros): void
    {
        if (filled($filtros['q'] ?? null)) {
            $this->buscar->filtrar($consulta, $filtros['q']);
        }
        if (filled($filtros['categoria'] ?? null)) {
            $consulta->whereHas('categoria', fn (Builder $c) => $c->whereRaw('lower(nombre) = ?', [Str::lower($filtros['categoria'])]));
        }
        if (filled($filtros['anaquel'] ?? null)) {
            $consulta->where('ubicacion', 'ilike', addcslashes($filtros['anaquel'], '%_\\').'%');
        }
    }
}
