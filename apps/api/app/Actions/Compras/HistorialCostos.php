<?php

namespace App\Actions\Compras;

use App\Models\CompraDetalle;
use App\Models\Repuesto;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/** A cuánto se compró un repuesto: solo compras registradas, las más recientes primero. */
class HistorialCostos
{
    private const POR_PAGINA = 10;

    public function __invoke(Repuesto $repuesto, int $pagina): LengthAwarePaginator
    {
        return CompraDetalle::query()
            ->join('compras', 'compras.id', '=', 'compra_detalles.compra_id')
            ->where('compra_detalles.repuesto_id', $repuesto->id)
            ->where('compras.estado', 'registrada')
            ->with('compra.proveedor')
            ->orderByDesc('compras.fecha_emision')->orderByDesc('compras.id')->orderByDesc('compra_detalles.id')
            ->paginate(self::POR_PAGINA, ['compra_detalles.*'], 'pagina', $pagina);
    }
}
