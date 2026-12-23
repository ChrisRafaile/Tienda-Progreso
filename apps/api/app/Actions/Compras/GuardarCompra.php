<?php

namespace App\Actions\Compras;

use App\Models\Compra;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Crea o reemplaza un borrador. No toca stock ni costos. */
class GuardarCompra
{
    public const DUPLICADA = 'Ese documento del proveedor ya está cargado.';

    public function __construct(private CalcularCompra $calcular) {}

    public function __invoke(?Compra $compra, array $datos, int $autorId): Compra
    {
        try {
            return DB::transaction(fn () => $this->guardar($compra, $datos, $autorId));
        } catch (UniqueConstraintViolationException) {
            // Dos personas cargando el mismo papel a la vez.
            throw ValidationException::withMessages(['numero' => self::DUPLICADA]);
        }
    }

    private function guardar(?Compra $compra, array $datos, int $autorId): Compra
    {
        $compra = $compra
            ? Compra::bloquear($compra->id, 'borrador', 'Una compra registrada no se edita: anúlala y vuelve a registrarla.')
            : new Compra(['usuario_id' => $autorId]);
        // Boletas y otros documentos siempre muestran lo que se pagó, con IGV.
        $conIgv = $datos['tipo_documento'] !== '01' || $datos['precios_con_igv'];
        $cuenta = ($this->calcular)(
            $datos['tipo_documento'], $conIgv, $datos['lineas'], $datos['total_documento'] ?? null,
        );

        $compra->fill([
            ...Arr::only($datos, ['proveedor_id', 'tipo_documento', 'serie', 'numero', 'fecha_emision', 'moneda']),
            ...Arr::only($cuenta, ['subtotal', 'igv', 'total']),
            'tipo_cambio' => $datos['moneda'] === 'USD' ? (string) $datos['tipo_cambio'] : '1',
            'precios_con_igv' => $conIgv,
        ])->save();
        $compra->detalles()->delete();
        $compra->detalles()->createMany(array_map(
            fn (array $linea, array $calculada) => [...$linea, ...$calculada], $datos['lineas'], $cuenta['lineas'],
        ));

        return $compra->refresh();
    }
}
