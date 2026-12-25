<?php

namespace App\Actions\Ventas;

use App\Models\Repuesto;
use Brick\Math\BigDecimal;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/** Qué se puede vender, mirado contra los repuestos ya bloqueados. Señala cada línea que falla. */
class ComprobarLineas
{
    /** @param  Collection<int, Repuesto>  $repuestos */
    public function __invoke(array $lineas, Collection $repuestos): void
    {
        $errores = [];
        foreach ($lineas as $i => $linea) {
            [$campo, $mensaje] = $this->falla($linea, $repuestos->get((int) $linea['repuesto_id']));
            if ($campo !== null) {
                $errores["lineas.{$i}.{$campo}"] = $mensaje;
            }
        }
        if ($errores !== []) {
            throw ValidationException::withMessages($errores);
        }
    }

    /** @return array{?string, ?string} el campo y lo que pasa con él */
    private function falla(array $linea, ?Repuesto $repuesto): array
    {
        return match (true) {
            $repuesto === null => ['repuesto_id', 'Ese repuesto no existe.'],
            ! $repuesto->activo => ['repuesto_id', "{$repuesto->nombre} está dado de baja."],
            BigDecimal::of($repuesto->precio_venta)->isZero() => [
                'repuesto_id', "{$repuesto->nombre} no tiene precio: el administrador debe ponerlo.",
            ],
            ! BigDecimal::of($repuesto->precio_venta)->isEqualTo((string) $linea['precio_unitario']) => [
                'precio_unitario', "{$repuesto->nombre} ahora cuesta S/ {$repuesto->precio_venta}: revisa antes de cobrar.",
            ],
            BigDecimal::of((string) $linea['cantidad'])->isGreaterThan($repuesto->stock_actual) => [
                'cantidad', "De {$repuesto->nombre} hay {$this->unidades($repuesto->stock_actual)} en el sistema.",
            ],
            default => [null, null],
        };
    }

    /** Sin los ceros de relleno: «hay 3», no «hay 3.000». */
    private function unidades(string $stock): string
    {
        return (string) BigDecimal::of($stock)->strippedOfTrailingZeros();
    }
}
