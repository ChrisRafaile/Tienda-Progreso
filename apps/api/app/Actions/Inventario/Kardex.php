<?php

namespace App\Actions\Inventario;

use App\Models\Repuesto;
use App\Support\DiaLima;
use App\Support\Pagina;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/** Lo que entró y salió de un repuesto, lo último primero: en el orden en que se movió el stock. */
class Kardex
{
    /** `$filtros` puede llevar `tipo` y los días `desde` y `hasta`, contados en Lima. */
    public function __invoke(Repuesto $repuesto, array $filtros, Pagina $pagina): LengthAwarePaginator
    {
        $consulta = $repuesto->movimientos()->with([
            'usuario:id,nombre',
            'compraDetalle:id,compra_id',
            'compraDetalle.compra:id,proveedor_id,tipo_documento,serie,numero',
            'compraDetalle.compra.proveedor:id,razon_social,nombre_comercial',
        ]);

        if (isset($filtros['tipo'])) {
            $consulta->where('tipo', $filtros['tipo']);
        }
        if (isset($filtros['desde'])) {
            $consulta->where('created_at', '>=', DiaLima::inicio($filtros['desde']));
        }
        if (isset($filtros['hasta'])) {
            $consulta->where('created_at', '<', DiaLima::fin($filtros['hasta']));
        }

        return $consulta->orderByDesc('id')->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);
    }
}
