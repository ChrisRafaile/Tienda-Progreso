<?php

namespace App\Actions\Reportes;

use App\Support\DiaLima;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * De un día de Lima a otro, qué cuenta como vendido y como devuelto. Una venta anulada no cuenta, ni
 * las notas que tenga: así una devolución total con la caja abierta no se resta dos veces.
 */
final class Periodo
{
    public function __construct(public readonly string $desde, public readonly string $hasta) {}

    /** Ventas completadas, por la fecha en que se cobraron. */
    public function ventas(): Builder
    {
        return $this->entre(DB::table('ventas as v')->where('v.estado', 'completada'), 'v.created_at');
    }

    /**
     * Notas de crédito, por la fecha en que se emitieron, con la venta que corrigen. La que reemplaza a
     * una rechazada no cuenta: lo devuelto ya lo cuenta la primera.
     */
    public function devoluciones(): Builder
    {
        $notas = DB::table('comprobantes as c')->join('ventas as v', 'v.id', '=', 'c.venta_id')
            ->where('c.tipo', '07')->whereNull('c.reemplaza_id')->where('v.estado', 'completada');

        return $this->entre($notas, 'c.emitido_en');
    }

    /** Los días del periodo, cortados en Lima. */
    public function entre(Builder $consulta, string $fecha): Builder
    {
        return $consulta->where($fecha, '>=', DiaLima::inicio($this->desde))->where($fecha, '<', DiaLima::fin($this->hasta));
    }

    public static function soles(int|string|BigDecimal $monto): string
    {
        return (string) BigDecimal::of($monto)->toScale(2, RoundingMode::HalfUp);
    }

    /** Cuántas ventas, cuánto, cuánto se devolvió y lo que queda. */
    public static function cifras(int $ventas, int|string $total, int|string $devuelto): array
    {
        return [
            'ventas' => $ventas, 'total' => self::soles($total), 'devoluciones' => self::soles($devuelto),
            'neto' => self::soles(BigDecimal::of($total)->minus($devuelto)),
        ];
    }
}
