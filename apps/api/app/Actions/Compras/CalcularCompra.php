<?php

namespace App\Actions\Compras;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Validation\ValidationException;

/** Las cuentas de un documento de compra, en su moneda y con decimales exactos. */
class CalcularCompra
{
    private const FACTURA = '01';

    private const IGV = '1.18';

    /** Diferencia con el total impreso que se toma por redondeo del proveedor. */
    private const MARGEN = '0.10';

    /** Lo que cabe en las columnas de dinero. */
    private const TOPE = '9999999999.99';

    /**
     * Solo la factura da crédito fiscal: en boletas y otros documentos el costo es lo pagado.
     *
     * @param  list<array{cantidad: mixed, precio_unitario: mixed}>  $lineas
     * @return array{subtotal: string, igv: string, total: string, lineas: list<array{costo_unitario: string, total: string}>}
     */
    public function __invoke(string $tipo, bool $conIgv, array $lineas, mixed $impreso = null): array
    {
        $factura = $tipo === self::FACTURA;
        $divisor = $factura && $conIgv ? self::IGV : '1';
        $digitado = $neto = BigDecimal::zero()->toScale(2);
        $calculadas = [];

        foreach ($lineas as $linea) {
            $precio = BigDecimal::of((string) $linea['precio_unitario']);
            $importe = $precio->multipliedBy((string) $linea['cantidad']);
            $sinIgv = $importe->dividedBy($divisor, 2, RoundingMode::HalfUp);
            $digitado = $digitado->plus($importe->toScale(2, RoundingMode::HalfUp));
            $neto = $neto->plus($sinIgv);
            $calculadas[] = [
                'costo_unitario' => (string) $precio->dividedBy($divisor, 4, RoundingMode::HalfUp),
                'total' => (string) $sinIgv,
            ];
        }

        return [...$this->totales($factura, $conIgv, $digitado, $neto, $impreso), 'lineas' => $calculadas];
    }

    private function totales(bool $factura, bool $conIgv, BigDecimal $digitado, BigDecimal $neto, mixed $impreso): array
    {
        $calculado = $factura && ! $conIgv
            ? $neto->multipliedBy(self::IGV)->toScale(2, RoundingMode::HalfUp)
            : $digitado;
        $total = $this->total($calculado, $impreso);
        $subtotal = match (true) {
            ! $factura => $total,
            $conIgv => $total->dividedBy(self::IGV, 2, RoundingMode::HalfUp),
            default => $neto,
        };

        return ['subtotal' => (string) $subtotal, 'igv' => (string) $total->minus($subtotal), 'total' => (string) $total];
    }

    /** Si el documento trae un total que difiere apenas, manda el impreso. */
    private function total(BigDecimal $calculado, mixed $impreso): BigDecimal
    {
        $total = $impreso === null ? $calculado : BigDecimal::of((string) $impreso)->toScale(2, RoundingMode::HalfUp);

        if ($total->minus($calculado)->abs()->isGreaterThan(self::MARGEN)) {
            throw ValidationException::withMessages(['total_documento' => "Las líneas suman {$calculado} y el "
                ."documento dice {$total}. Revisa cantidades, precios e IGV."]);
        }
        if ($total->isGreaterThan(self::TOPE)) {
            throw ValidationException::withMessages(['lineas' => 'El total es demasiado grande: revisa cantidades y precios.']);
        }

        return $total;
    }
}
