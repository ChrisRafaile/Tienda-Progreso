<?php

namespace App\Actions\Inventario;

use App\Models\ConteoInicial;
use App\Models\Repuesto;
use App\Support\Pagina;
use Illuminate\Database\Eloquent\Builder;

/** Cuánto va contado de lo activo y qué falta, en el orden en que se camina la tienda. */
class AvanceConteo
{
    public function __invoke(Pagina $pagina): array
    {
        $contado = fn ($q) => $q->selectRaw('1')->from((new ConteoInicial)->getTable())
            ->whereColumn('conteos_iniciales.repuesto_id', 'repuestos.id');
        $activos = fn (): Builder => Repuesto::query()->where('activo', true);
        $faltan = $activos()->whereNotExists($contado)
            ->orderByRaw('ubicacion asc nulls last')->orderBy('nombre')->orderBy('id')
            ->paginate($pagina->tamano, ['id', 'sku', 'nombre', 'ubicacion', 'unidad_medida'], 'page', $pagina->numero);

        return [
            'total' => $activos()->count(),
            'contados' => $activos()->whereExists($contado)->count(),
            'pendientes' => collect($faltan->items())->map->only(['id', 'sku', 'nombre', 'ubicacion', 'unidad_medida'])->all(),
            'pagina' => $faltan->currentPage(),
            'por_pagina' => $faltan->perPage(),
        ];
    }
}
