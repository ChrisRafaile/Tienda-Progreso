<?php

namespace App\Actions\Catalogo;

use App\Models\Auditoria;
use App\Models\Categoria;
use App\Models\Marca;
use App\Models\Repuesto;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class GuardarRepuesto
{
    /** Crea o actualiza. Lo que no llega en `$datos` se queda como está. */
    public function __invoke(?Repuesto $repuesto, array $datos, int $autorId): Repuesto
    {
        return DB::transaction(function () use ($repuesto, $datos, $autorId) {
            // Bloqueada: el precio «antes» de la auditoría no puede estar desfasado.
            $repuesto = $repuesto ? Repuesto::lockForUpdate()->findOrFail($repuesto->id) : new Repuesto;
            $precioAntes = $repuesto->exists ? $repuesto->precio_venta : null;

            $this->asignar($repuesto, $datos);
            $repuesto->save();

            if (array_key_exists('codigos', $datos)) {
                $repuesto->codigos()->delete();
                $repuesto->codigos()->createMany($datos['codigos']);
            }
            $repuesto->refresh()->load(['marca', 'categoria', 'codigos']);
            $this->auditar($repuesto, $datos, $precioAntes, $autorId);

            return $repuesto;
        });
    }

    private function asignar(Repuesto $repuesto, array $datos): void
    {
        $repuesto->fill(Arr::except($datos, ['marca', 'categoria', 'codigos']));

        if (isset($datos['marca'])) {
            $repuesto->marca()->associate(Marca::llamada($datos['marca']));
        }
        if (array_key_exists('categoria', $datos)) {
            $repuesto->categoria()->associate($datos['categoria'] === null ? null : Categoria::llamada($datos['categoria']));
        }
    }

    private function auditar(Repuesto $repuesto, array $datos, ?string $precioAntes, int $autorId): void
    {
        $registrar = fn (string $accion, array $detalle) => Auditoria::registrar(
            $accion, 'repuesto', $repuesto->id, $autorId, $detalle,
        );

        if ($precioAntes === null) {
            $registrar('repuesto.creado', ['sku' => $repuesto->sku, 'precio_venta' => $repuesto->precio_venta]);

            return;
        }
        if ($precioAntes !== $repuesto->precio_venta) {
            $registrar('repuesto.precio', ['antes' => $precioAntes, 'despues' => $repuesto->precio_venta]);
        }
        if ($otros = Arr::except($datos, ['precio_venta'])) {
            $registrar('repuesto.actualizado', $otros);
        }
    }
}
