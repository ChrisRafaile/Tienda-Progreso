<?php

namespace App\Actions\Ventas;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Validation\ValidationException;

/**
 * Las cuentas de una venta, con decimales exactos. Los precios incluyen IGV, y la base se saca línea
 * por línea para que la cabecera sume igual que el comprobante.
 */
class CalcularVenta
{
    private const IGV = '1.18';

    /** Cuántas veces cabe la rebaja en el importe para no pasar del 10 %. */
    private const TOPE_REBAJA = 10;

    public function __construct(private readonly RepartirPagos $repartir) {}

    /**
     * @param  list<array{cantidad: mixed, precio: mixed, descuento: mixed, afectacion: string}>  $lineas
     * @return array{cabecera: array, lineas: list<array{total: string, descuento: string}>, pagos: list<array>, vuelto: string}
     */
    public function __invoke(array $lineas, array $pagos, bool $sinTope): array
    {
        $calculadas = [];
        foreach ($lineas as $i => $linea) {
            $calculadas[$i] = $this->linea($i, $linea, $sinTope);
        }
        $total = $this->suma(array_column($calculadas, 'total'));
        if (! $total->isPositive()) {
            throw ValidationException::withMessages(['lineas' => 'El total no puede quedar en cero.']);
        }
        $reparto = ($this->repartir)($total, $pagos);
        $calculadas = $this->rebajar($calculadas, $reparto['redondeo']);

        return [
            'cabecera' => [...$this->bases($calculadas), 'redondeo' => (string) $reparto['redondeo']],
            'lineas' => array_map(fn (array $l) => [
                'total' => (string) $l['total'], 'descuento' => (string) $l['descuento'],
            ], $calculadas),
            'pagos' => $reparto['pagos'],
            'vuelto' => (string) $reparto['vuelto'],
        ];
    }

    private function linea(int $i, array $linea, bool $sinTope): array
    {
        $bruto = BigDecimal::of((string) $linea['precio'])->multipliedBy((string) $linea['cantidad'])
            ->toScale(2, RoundingMode::HalfUp);
        $descuento = BigDecimal::of((string) $linea['descuento'])->toScale(2);
        $error = match (true) {
            $descuento->isGreaterThan($bruto) => 'La rebaja supera el importe de la línea.',
            ! $sinTope && $descuento->multipliedBy(self::TOPE_REBAJA)->isGreaterThan($bruto) => 'Más de 10 % de rebaja lo aplica solo el administrador.',
            default => null,
        };
        if ($error) {
            throw ValidationException::withMessages(["lineas.{$i}.descuento" => $error]);
        }

        return ['total' => $bruto->minus($descuento), 'descuento' => $descuento, 'afectacion' => $linea['afectacion']];
    }

    /** El redondeo se anota como rebaja, empezando por la línea más grande. */
    private function rebajar(array $lineas, BigDecimal $redondeo): array
    {
        $orden = array_keys($lineas);
        usort($orden, fn (int $a, int $b) => $lineas[$b]['total']->compareTo($lineas[$a]['total']));

        foreach ($orden as $i) {
            $parte = BigDecimal::min($redondeo, $lineas[$i]['total']);
            $lineas[$i]['total'] = $lineas[$i]['total']->minus($parte);
            $lineas[$i]['descuento'] = $lineas[$i]['descuento']->plus($parte);
            $redondeo = $redondeo->minus($parte);
        }

        return $lineas;
    }

    /** El importe sin IGV de una línea; lo exonerado y lo inafecto no lo llevan. */
    public static function base(BigDecimal $total, string $afectacion): BigDecimal
    {
        return $afectacion === '10' ? $total->dividedBy(self::IGV, 2, RoundingMode::HalfUp) : $total;
    }

    /** Lo mismo que `base`, para sumar en la base de datos líneas de `d`, redondeando cada una. */
    public static function baseSql(string $total): string
    {
        return "case when d.afectacion_igv = '10' then round({$total} / ".self::IGV.", 2) else {$total} end";
    }

    /**
     * La cabecera a partir de las líneas. Catálogo 07: 10 gravado, 20 exonerado, 30 inafecto.
     *
     * @param  list<array{total: BigDecimal, afectacion: string}>  $lineas
     */
    public function bases(array $lineas): array
    {
        $sumas = array_fill_keys(['10', '20', '30'], []);
        $igv = [];

        foreach ($lineas as $linea) {
            $base = self::base($linea['total'], $linea['afectacion']);
            $igv[] = $linea['total']->minus($base);
            $sumas[$linea['afectacion']][] = $base;
        }

        return [
            'op_gravada' => (string) $this->suma($sumas['10']),
            'op_exonerada' => (string) $this->suma($sumas['20']),
            'op_inafecta' => (string) $this->suma($sumas['30']),
            'igv' => (string) $this->suma($igv),
            'total' => (string) $this->suma(array_column($lineas, 'total')),
        ];
    }

    private function suma(array $montos): BigDecimal
    {
        return array_reduce($montos, fn (BigDecimal $suma, BigDecimal $m) => $suma->plus($m), BigDecimal::zero()->toScale(2));
    }
}
