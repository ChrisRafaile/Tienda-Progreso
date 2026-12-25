<?php

namespace App\Actions\Caja;

use App\Models\SesionCaja;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Facades\DB;

/** Lo que se movió en una caja: ingresos, egresos y lo vendido por cada medio. */
class TotalesCaja
{
    private const OTROS_MEDIOS = ['yape', 'plin', 'tarjeta', 'deposito'];

    public function __invoke(SesionCaja $caja): array
    {
        $manual = $caja->movimientos()->groupBy('tipo')->selectRaw('tipo, sum(monto) as total')->pluck('total', 'tipo');
        $ventas = DB::table('venta_pagos as p')->join('ventas as v', 'v.id', '=', 'p.venta_id')
            ->where('v.sesion_caja_id', $caja->id)->where('v.estado', 'completada')
            ->groupBy('p.medio')->selectRaw('p.medio, sum(p.monto) as total')->pluck('total', 'medio');

        return [
            'ingresos' => $this->soles($manual['ingreso'] ?? 0),
            'egresos' => $this->soles($manual['egreso'] ?? 0),
            'ventas_efectivo' => $this->soles($ventas['efectivo'] ?? 0),
            'otros_medios' => collect(self::OTROS_MEDIOS)->mapWithKeys(fn ($m) => [$m => $this->soles($ventas[$m] ?? 0)])->all(),
        ];
    }

    /** Lo que debería haber en el cajón: inicial + ventas en efectivo + ingresos − egresos. */
    public function esperado(SesionCaja $caja): string
    {
        $totales = $this($caja);

        return (string) BigDecimal::of($caja->monto_inicial)->plus($totales['ventas_efectivo'])
            ->plus($totales['ingresos'])->minus($totales['egresos']);
    }

    private function soles(int|string $monto): string
    {
        return (string) BigDecimal::of($monto)->toScale(2, RoundingMode::HalfUp);
    }
}
