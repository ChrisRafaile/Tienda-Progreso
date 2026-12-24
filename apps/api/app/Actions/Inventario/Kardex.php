<?php

namespace App\Actions\Inventario;

use App\Models\Repuesto;
use App\Support\Pagina;
use Carbon\CarbonImmutable;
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
            $consulta->where('created_at', '>=', $this->inicioDelDia($filtros['desde'])->toIso8601String());
        }
        if (isset($filtros['hasta'])) {
            $consulta->where('created_at', '<', $this->inicioDelDia($filtros['hasta'])->addDay()->toIso8601String());
        }

        return $consulta->orderByDesc('id')->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);
    }

    private function inicioDelDia(string $dia): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $dia, 'America/Lima');
    }
}
