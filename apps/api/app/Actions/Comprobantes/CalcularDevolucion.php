<?php

namespace App\Actions\Comprobantes;

use App\Models\VentaDetalle;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Cuánto se devuelve de cada línea: proporcional a lo que se pagó, y entre todas las notas nunca más
 * de lo vendido. La que completa una línea se lleva lo que falte, sin céntimos sueltos.
 */
class CalcularDevolucion
{
    /**
     * @param  Collection<int, VentaDetalle>  $vendidas  por id
     * @param  list<array{venta_detalle_id: int, cantidad: mixed}>  $pedidas
     * @param  Collection  $devuelto  lo ya devuelto, por línea
     * @return list<array{detalle: VentaDetalle, cantidad: string, total: string, completa: bool}>
     */
    public function __invoke(Collection $vendidas, array $pedidas, Collection $devuelto): array
    {
        $lineas = [];
        foreach (array_values($pedidas) as $i => $pedida) {
            $detalle = $vendidas->get($pedida['venta_detalle_id']);
            $this->exigir($detalle !== null, "lineas.{$i}.venta_detalle_id", 'Esa línea no es de esta venta.');
            $lineas[] = $this->linea($i, $detalle, (string) $pedida['cantidad'], $devuelto->get($detalle->id));
        }

        return $lineas;
    }

    private function linea(int $i, VentaDetalle $detalle, string $pedida, ?object $antes): array
    {
        $queda = BigDecimal::of($detalle->cantidad)->minus($antes->cantidad ?? '0');
        $cantidad = BigDecimal::of($pedida)->toScale(3);
        $this->exigir(! $cantidad->isGreaterThan($queda), "lineas.{$i}.cantidad",
            'Solo quedan '.rtrim(rtrim((string) $queda, '0'), '.')." por devolver de {$detalle->descripcion}.");

        $resto = BigDecimal::of($detalle->total)->minus($antes->total ?? '0');
        $parte = BigDecimal::of($detalle->total)->multipliedBy($cantidad)->dividedBy($detalle->cantidad, 2, RoundingMode::HalfUp);
        $total = $cantidad->isEqualTo($queda) ? $resto : BigDecimal::min($resto, $parte);
        $this->exigir($total->isPositive(), "lineas.{$i}.cantidad", 'Con esa cantidad el importe queda en S/ 0.00.');

        return [
            'detalle' => $detalle, 'cantidad' => (string) $cantidad, 'total' => (string) $total,
            'completa' => $cantidad->isEqualTo($detalle->cantidad),
        ];
    }

    private function exigir(bool $cumple, string $campo, string $mensaje): void
    {
        if (! $cumple) {
            throw ValidationException::withMessages([$campo => $mensaje]);
        }
    }
}
