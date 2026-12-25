<?php

namespace App\Actions\Comprobantes;

use App\Models\Auditoria;
use App\Models\Cliente;
use Illuminate\Support\Facades\DB;

class GuardarCliente
{
    public function __invoke(?Cliente $cliente, array $datos, int $autorId): Cliente
    {
        return DB::transaction(function () use ($cliente, $datos, $autorId) {
            $cliente ??= new Cliente;
            $nuevo = ! $cliente->exists;
            $cliente->fill($datos)->save();

            // La bitácora no se puede borrar: se anota qué cambió, nunca datos personales.
            $campos = array_values(array_diff(array_keys($cliente->getChanges()), ['updated_at']));
            if ($nuevo || $campos !== []) {
                Auditoria::registrar(
                    $nuevo ? 'cliente.creado' : 'cliente.actualizado',
                    'cliente', $cliente->id, $autorId,
                    $nuevo ? [] : ['campos' => $campos],
                );
            }

            return $cliente;
        });
    }
}
