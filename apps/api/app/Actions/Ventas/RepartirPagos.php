<?php

namespace App\Actions\Ventas;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Validation\ValidationException;

/**
 * Cuadra los pagos con el total. Lo que se paga en efectivo se redondea hacia abajo, a favor del
 * cliente, a la moneda más chica que circula; lo recibido de más es el vuelto.
 */
class RepartirPagos
{
    /**
     * @param  list<array{medio: string, monto: mixed, referencia?: ?string}>  $pagos  En efectivo, lo recibido.
     * @return array{redondeo: BigDecimal, vuelto: BigDecimal, pagos: list<array>} En efectivo, lo cobrado.
     */
    public function __invoke(BigDecimal $total, array $pagos): array
    {
        $cero = BigDecimal::zero()->toScale(2);
        $efectivo = null;
        $otros = $cero;

        foreach ($pagos as $pago) {
            if ($pago['medio'] === 'efectivo') {
                $efectivo = BigDecimal::of((string) $pago['monto'])->toScale(2);
            } else {
                $otros = $otros->plus((string) $pago['monto']);
            }
        }
        $porCobrar = $total->minus($otros);
        $this->exigir(! $porCobrar->isNegative(), "Lo cobrado sin efectivo supera el total de S/ {$total}.");
        if ($efectivo === null) {
            $this->exigir($porCobrar->isZero(), "Falta S/ {$porCobrar} para completar el total.");

            return ['redondeo' => $cero, 'vuelto' => $cero, 'pagos' => $pagos];
        }
        $this->exigir($porCobrar->isPositive(), 'El total ya está cubierto: quita el efectivo.');

        return $this->enEfectivo($porCobrar, $efectivo, $pagos);
    }

    private function enEfectivo(BigDecimal $porCobrar, BigDecimal $recibido, array $pagos): array
    {
        $cobrado = $porCobrar->toScale(1, RoundingMode::Down)->toScale(2);
        $falta = $cobrado->minus($recibido);
        $this->exigir(! $falta->isPositive(), "Falta S/ {$falta} para completar el total.");

        $aplicados = [];
        foreach ($pagos as $pago) {
            if ($pago['medio'] !== 'efectivo') {
                $aplicados[] = $pago;
            } elseif ($cobrado->isPositive()) {
                $aplicados[] = [...$pago, 'monto' => (string) $cobrado];
            }
        }

        return ['redondeo' => $porCobrar->minus($cobrado), 'vuelto' => $recibido->minus($cobrado), 'pagos' => $aplicados];
    }

    private function exigir(bool $cumple, string $mensaje): void
    {
        if (! $cumple) {
            throw ValidationException::withMessages(['pagos' => $mensaje]);
        }
    }
}
