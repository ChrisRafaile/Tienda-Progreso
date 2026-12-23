<?php

namespace App\Actions\Compras;

use App\Models\Auditoria;
use App\Models\Proveedor;
use Illuminate\Support\Facades\DB;

class GuardarProveedor
{
    /** Crea o actualiza. Lo que no llega en `$datos` se queda como está. */
    public function __invoke(?Proveedor $proveedor, array $datos, int $autorId): Proveedor
    {
        return DB::transaction(function () use ($proveedor, $datos, $autorId) {
            $proveedor ??= new Proveedor;
            $nuevo = ! $proveedor->exists;
            $proveedor->fill($datos)->save();

            // La bitácora no se puede borrar: se anota qué cambió, no los datos de contacto.
            $campos = array_values(array_diff(array_keys($proveedor->getChanges()), ['updated_at']));
            if ($nuevo || $campos !== []) {
                Auditoria::registrar(
                    $nuevo ? 'proveedor.creado' : 'proveedor.actualizado',
                    'proveedor', $proveedor->id, $autorId,
                    $nuevo ? ['ruc' => $proveedor->ruc] : ['campos' => $campos],
                );
            }

            return $proveedor;
        });
    }
}
