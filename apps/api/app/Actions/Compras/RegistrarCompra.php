<?php

namespace App\Actions\Compras;

use App\Models\Auditoria;
use App\Models\Compra;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Pasa el borrador al kardex: entra lo facturado, sale lo provisional y se promedia el costo. */
class RegistrarCompra
{
    public function __invoke(Compra $compra, array $datos, int $autorId): Compra
    {
        return DB::transaction(function () use ($compra, $datos, $autorId) {
            $compra = Compra::bloquear($compra->id, 'borrador', 'Solo se puede registrar un borrador.');
            $lineas = $compra->detalles->groupBy('repuesto_id');
            $repuestos = Repuesto::bloquearVarios($lineas->keys());
            $pendientes = MovimientoStock::porRegularizar()->whereIn('repuesto_id', $lineas->keys())->get();
            $cubiertos = $this->cubiertos($pendientes, $datos);

            foreach ($lineas as $id => $suyas) {
                $this->ingresar($compra, $repuestos[$id], $suyas, [
                    'pendientes' => $pendientes->where('repuesto_id', $id),
                    'cubiertos' => $cubiertos->where('repuesto_id', $id),
                ], $autorId);
            }
            $compra->update(['estado' => 'registrada', 'registrada_en' => now()]);
            Auditoria::registrar('compra.registrada', 'compra', $compra->id, $autorId, [
                'documento' => $compra->documento(), 'total' => $compra->total, 'moneda' => $compra->moneda,
                'ingresos_cubiertos' => $cubiertos->modelKeys(),
            ]);

            return $compra;
        });
    }

    /** Cada ingreso pendiente exige una respuesta: si no, la mercadería se contaría dos veces. */
    private function cubiertos(Collection $pendientes, array $datos): Collection
    {
        $cubrir = array_map('intval', $datos['regularizar'] ?? []);
        $dejar = array_map('intval', $datos['dejar_pendientes'] ?? []);
        $ids = $pendientes->modelKeys();
        $error = match (true) {
            array_diff($cubrir, $ids) !== [] => 'Ese ingreso ya no está pendiente o es de otro repuesto.',
            array_diff($ids, $cubrir, $dejar) !== [] => 'Hay ingresos rápidos sin factura de estos repuestos: '
                .'indica si esta compra los cubre.',
            default => null,
        };
        if ($error) {
            throw ValidationException::withMessages(['regularizar' => $error]);
        }

        return $pendientes->whereIn('id', $cubrir);
    }

    private function ingresar(Compra $compra, Repuesto $repuesto, Collection $lineas, array $ingresos, int $autorId): void
    {
        abort_unless($repuesto->activo, 422, "{$repuesto->nombre} está dado de baja: reactívalo antes de registrar.");
        $cantidad = $this->suma($lineas);
        $stock = BigDecimal::of($repuesto->stock_actual);
        abort_if(
            $stock->plus($cantidad)->minus($this->suma($ingresos['cubiertos']))->isNegative(),
            422, "No se puede registrar: {$repuesto->nombre} quedaría con stock negativo. "
                .'Revisa la cantidad de la factura o del ingreso rápido.',
        );
        // Lo provisional no tiene costo: no pesa en el promedio, se cubra ahora o después.
        $conCosto = $stock->minus($this->suma($ingresos['pendientes']));
        $previo = $repuesto->costo_promedio;
        $valor = $this->mover($compra, $lineas, $ingresos['cubiertos'], $autorId);

        foreach ($lineas as $linea) {
            $linea->update(['costo_promedio_previo' => $previo]);
        }
        $repuesto->forceFill(['costo_promedio' => CostoPromedio::alEntrar(
            (string) $conCosto, $previo, (string) $cantidad, (string) $valor,
        )])->save();
    }

    /** Devuelve cuánto costó en soles lo que entró. */
    private function mover(Compra $compra, Collection $lineas, Collection $cubiertos, int $autorId): BigDecimal
    {
        $valor = BigDecimal::zero();
        $fila = ['repuesto_id' => $lineas->first()->repuesto_id, 'usuario_id' => $autorId];

        foreach ($lineas as $linea) {
            $costo = BigDecimal::of($linea->costo_unitario)->multipliedBy($compra->tipo_cambio)
                ->toScale(4, RoundingMode::HalfUp);
            $valor = $valor->plus($costo->multipliedBy($linea->cantidad));
            MovimientoStock::create([
                ...$fila, 'tipo' => 'compra', 'cantidad' => $linea->cantidad,
                'costo_unitario' => (string) $costo, 'compra_detalle_id' => $linea->id,
            ]);
        }
        foreach ($cubiertos as $ingreso) {
            MovimientoStock::create([
                ...$fila, 'tipo' => 'regularizacion', 'cantidad' => "-{$ingreso->cantidad}",
                'regulariza_id' => $ingreso->id, 'compra_detalle_id' => $lineas->first()->id,
            ]);
        }

        return $valor;
    }

    private function suma(Collection $filas): BigDecimal
    {
        return $filas->reduce(fn (BigDecimal $total, $fila) => $total->plus($fila->cantidad), BigDecimal::zero());
    }
}
