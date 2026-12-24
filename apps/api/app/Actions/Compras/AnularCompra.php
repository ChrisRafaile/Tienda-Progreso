<?php

namespace App\Actions\Compras;

use App\Models\Auditoria;
use App\Models\Compra;
use App\Models\CompraDetalle;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use Brick\Math\BigDecimal;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Deshace una compra registrada con movimientos contrarios: el kardex no se edita. */
class AnularCompra
{
    public function __invoke(Compra $compra, string $motivo, int $autorId): Compra
    {
        return DB::transaction(function () use ($compra, $motivo, $autorId) {
            $compra = Compra::bloquear($compra->id, 'registrada', 'Solo se puede anular una compra registrada.');
            $lineas = $compra->detalles->groupBy('repuesto_id');
            $repuestos = Repuesto::bloquearVarios($lineas->keys());
            $movimientos = MovimientoStock::whereIn('compra_detalle_id', $compra->detalles->modelKeys())
                ->orderBy('id')->get()->groupBy('repuesto_id');

            foreach ($lineas as $id => $suyas) {
                $this->revertir($compra, $repuestos[$id], $suyas, $movimientos[$id], $motivo, $autorId);
            }
            $compra->update(['estado' => 'anulada']);
            Auditoria::registrar('compra.anulada', 'compra', $compra->id, $autorId, [
                'documento' => $compra->documento(), 'motivo' => $motivo,
            ]);

            return $compra;
        });
    }

    private function revertir(Compra $compra, Repuesto $repuesto, Collection $lineas, Collection $movimientos, string $motivo, int $autorId): void
    {
        $entradas = $movimientos->where('tipo', 'compra');
        $cubiertos = $movimientos->where('tipo', 'regularizacion');
        $compradas = $this->suma($entradas);
        // Lo cubierto era negativo: vuelve a la estantería como ingreso sin factura.
        $neto = $compradas->plus($this->suma($cubiertos));
        abort_if(
            BigDecimal::of($repuesto->stock_actual)->minus($neto)->isNegative(),
            422, "No se puede anular: de {$repuesto->nombre} quedan {$this->texto($repuesto->stock_actual)} en stock "
                ."y la compra trajo {$this->texto($compradas)}. Parte ya salió.",
        );
        $this->restaurarCosto($repuesto, $lineas, $entradas);
        $fila = ['repuesto_id' => $repuesto->id, 'usuario_id' => $autorId];

        // Primero entra lo provisional, para que el stock no pase por negativo.
        foreach ($cubiertos as $cubierto) {
            MovimientoStock::create([
                ...$fila, 'tipo' => 'ingreso_rapido', 'cantidad' => (string) BigDecimal::of($cubierto->cantidad)->negated(),
                'motivo' => "Vuelve a estar pendiente: se anuló la compra {$compra->documento()}.",
            ]);
        }
        foreach ($entradas as $entrada) {
            MovimientoStock::create([
                ...$fila, 'tipo' => 'anulacion_compra', 'cantidad' => "-{$entrada->cantidad}", 'motivo' => $motivo,
                'costo_unitario' => $entrada->costo_unitario, 'compra_detalle_id' => $entrada->compra_detalle_id,
            ]);
        }
    }

    /**
     * Si nada entró después, vuelve el promedio de antes. Si entró otra compra, se quita solo
     * la parte de esta, y los «previos» posteriores dejan de servir porque la incluían.
     */
    private function restaurarCosto(Repuesto $repuesto, Collection $lineas, Collection $entradas): void
    {
        $posteriores = MovimientoStock::where('repuesto_id', $repuesto->id)->where('tipo', 'compra')
            ->where('id', '>', $entradas->max('id'))
            ->whereIn('compra_detalle_id', CompraDetalle::query()->select('compra_detalles.id')
                ->join('compras', 'compras.id', '=', 'compra_detalles.compra_id')->where('compras.estado', 'registrada'))
            ->pluck('compra_detalle_id');
        $previo = $lineas->first()->costo_promedio_previo;

        if ($posteriores->isNotEmpty() || $previo === null) {
            $pendientes = MovimientoStock::porRegularizar()->where('repuesto_id', $repuesto->id)->get();
            $valor = $entradas->reduce(
                fn (BigDecimal $total, $e) => $total->plus(BigDecimal::of($e->costo_unitario)->multipliedBy($e->cantidad)),
                BigDecimal::zero(),
            );
            $previo = CostoPromedio::alSalir(
                (string) BigDecimal::of($repuesto->stock_actual)->minus($this->suma($pendientes)),
                $repuesto->costo_promedio, (string) $this->suma($entradas), (string) $valor,
            );
            CompraDetalle::whereIn('id', $posteriores)->update(['costo_promedio_previo' => null]);
        }
        $repuesto->forceFill(['costo_promedio' => $previo])->save();
    }

    private function suma(Collection $movimientos): BigDecimal
    {
        return $movimientos->reduce(fn (BigDecimal $total, $m) => $total->plus($m->cantidad), BigDecimal::zero());
    }

    /** «2.000» se lee «2». */
    private function texto(BigDecimal|string $cantidad): string
    {
        $texto = (string) $cantidad;

        return str_contains($texto, '.') ? rtrim(rtrim($texto, '0'), '.') : $texto;
    }
}
