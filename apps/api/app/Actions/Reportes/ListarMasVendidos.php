<?php

namespace App\Actions\Reportes;

use App\Support\Pagina;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/** Lo más vendido del periodo, por repuesto, marca o categoría. */
class ListarMasVendidos
{
    /** Por grupo: lo que lo identifica, lo que se lee y el SKU, que solo tiene un repuesto. */
    private const GRUPOS = [
        'repuesto' => ['r.id', 'r.nombre', 'r.sku'],
        'marca' => ['ma.id', 'ma.nombre', null],
        'categoria' => ['ca.id', 'ca.nombre', null],
    ];

    public function __construct(private readonly LineasVendidas $lineas) {}

    public function __invoke(Periodo $periodo, array $filtros, Pagina $pagina): LengthAwarePaginator
    {
        [$id, $nombre, $sku] = self::GRUPOS[$filtros['agrupar'] ?? 'repuesto'];
        $primero = ($filtros['orden'] ?? 'unidades') === 'importe' ? 'venta' : 'unidades';

        return ($this->lineas)($periodo, $filtros)
            ->selectRaw("{$id} as id, coalesce({$nombre}, 'Sin categoría') as nombre, ".($sku ?? 'null').' as sku,
                sum(m.cantidad) as unidades, '.LineasVendidas::sumas())
            ->groupBy(array_filter([$id, $nombre, $sku]))
            // Lo que se vendió y se devolvió entero en el periodo no vendió nada.
            ->havingRaw('sum(m.cantidad) <> 0 or sum(m.venta) <> 0')
            ->orderByDesc($primero)->orderBy('nombre')->orderBy('id')
            ->paginate($pagina->tamano, ['*'], 'page', $pagina->numero)
            ->through(fn (object $fila) => [
                'id' => $fila->id, 'nombre' => $fila->nombre, 'sku' => $fila->sku, 'unidades' => $fila->unidades,
                ...array_diff_key(Margen::de($fila), ['venta_con_costo' => null]),
            ]);
    }
}
