<?php

namespace App\Actions\Reportes;

use App\Models\VentaPago;
use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/** Hoy y el periodo, con lo cobrado por cada medio y por cada vendedor. Todo se suma en la base. */
class ResumirVentas
{
    public function __invoke(Periodo $periodo): array
    {
        $hoy = CarbonImmutable::now('America/Lima')->toDateString();

        return [
            'desde' => $periodo->desde,
            'hasta' => $periodo->hasta,
            'hoy' => $this->totales(new Periodo($hoy, $hoy)),
            'periodo' => $this->totales($periodo),
            'por_medio' => $this->porMedio($periodo),
            'por_vendedor' => $this->porVendedor($periodo),
        ];
    }

    private function totales(Periodo $periodo): array
    {
        $ventas = $periodo->ventas()->selectRaw('count(*) as cuantas, coalesce(sum(v.total), 0) as total')->first();
        $devuelto = $periodo->devoluciones()->selectRaw('coalesce(sum(c.total), 0) as total')->value('total');

        return Periodo::cifras((int) $ventas->cuantas, $ventas->total, $devuelto);
    }

    /** Lo devuelto se resta del medio por el que se devolvió, que puede no ser el del cobro. */
    private function porMedio(Periodo $periodo): array
    {
        $cobrado = $periodo->ventas()->join('venta_pagos as p', 'p.venta_id', '=', 'v.id')
            ->groupBy('p.medio')->selectRaw('p.medio, sum(p.monto) as total')->pluck('total', 'medio');
        $devuelto = $periodo->devoluciones()->groupBy('c.devolucion_medio')
            ->selectRaw('c.devolucion_medio, sum(c.total) as total')->pluck('total', 'devolucion_medio');

        return array_map(fn (string $medio) => [
            'medio' => $medio,
            'cobrado' => Periodo::soles($cobrado[$medio] ?? 0),
            'devuelto' => Periodo::soles($devuelto[$medio] ?? 0),
            'neto' => Periodo::soles(BigDecimal::of($cobrado[$medio] ?? 0)->minus($devuelto[$medio] ?? 0)),
        ], VentaPago::MEDIOS);
    }

    /** Quien solo tiene devoluciones en el periodo también sale: su venta es de antes. */
    private function porVendedor(Periodo $periodo): array
    {
        $vendido = $periodo->ventas()->groupBy('v.vendedor_id')
            ->selectRaw('v.vendedor_id, count(*) as cuantas, sum(v.total) as total')->get()->keyBy('vendedor_id');
        $devuelto = $periodo->devoluciones()->groupBy('v.vendedor_id')
            ->selectRaw('v.vendedor_id, sum(c.total) as total')->pluck('total', 'vendedor_id');
        $ids = $vendido->keys()->merge($devuelto->keys())->unique();
        $nombres = DB::table('usuarios')->whereIn('id', $ids)->pluck('nombre', 'id');

        return $ids->map(fn (int $id) => [
            'vendedor_id' => $id,
            'nombre' => $nombres[$id],
            ...Periodo::cifras((int) ($vendido[$id]->cuantas ?? 0), $vendido[$id]->total ?? 0, $devuelto[$id] ?? 0),
        ])->sortBy([fn (array $a, array $b) => BigDecimal::of($b['neto'])->compareTo($a['neto']), ['nombre', 'asc']])->values()->all();
    }
}
