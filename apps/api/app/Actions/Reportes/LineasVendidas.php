<?php

namespace App\Actions\Reportes;

use App\Actions\Ventas\CalcularVenta;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Cada línea vendida del periodo y, en negativo, cada línea devuelta en él: sin IGV y con el costo que
 * se guardó al vender. Un costo en 0 es «no se sabe», y esas líneas se suman aparte.
 */
final class LineasVendidas
{
    /** @param array{marca?: ?string, categoria?: ?string} $filtros */
    public function __invoke(Periodo $periodo, array $filtros): Builder
    {
        $vendidas = $this->columnas(
            $periodo->ventas()->join('venta_detalles as d', 'd.venta_id', '=', 'v.id'), 'd.cantidad', 'd.total',
        );
        $devueltas = $this->columnas(
            $periodo->devoluciones()->join('nota_credito_detalles as n', 'n.comprobante_id', '=', 'c.id')
                ->join('venta_detalles as d', 'd.id', '=', 'n.venta_detalle_id'),
            '(-n.cantidad)', '(-n.total)',
        );

        return DB::query()->fromSub($vendidas->unionAll($devueltas), 'm')
            ->join('repuestos as r', 'r.id', '=', 'm.repuesto_id')
            ->join('marcas as ma', 'ma.id', '=', 'r.marca_id')
            ->leftJoin('categorias as ca', 'ca.id', '=', 'r.categoria_id')
            ->when($filtros['marca'] ?? null, fn (Builder $q, string $marca) => $q->where('ma.nombre', $marca))
            ->when($filtros['categoria'] ?? null, fn (Builder $q, string $categoria) => $q->where('ca.nombre', $categoria));
    }

    /** Lo que se suma de esas líneas, para el periodo entero o por grupo. */
    public static function sumas(): string
    {
        return 'coalesce(sum(m.venta), 0) as venta,
            coalesce(sum(m.venta) filter (where m.con_costo), 0) as venta_con_costo,
            coalesce(sum(m.costo) filter (where m.con_costo), 0) as costo,
            coalesce(sum(m.venta) filter (where not m.con_costo), 0) as sin_costo';
    }

    private function columnas(Builder $consulta, string $cantidad, string $total): Builder
    {
        return $consulta->selectRaw("d.repuesto_id, {$cantidad} as cantidad, ".CalcularVenta::baseSql($total).' as venta,
            '.$cantidad.' * d.costo_unitario as costo, d.costo_unitario > 0 as con_costo');
    }
}
