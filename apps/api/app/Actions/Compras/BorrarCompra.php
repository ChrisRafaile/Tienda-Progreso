<?php

namespace App\Actions\Compras;

use App\Models\Auditoria;
use App\Models\Compra;
use Illuminate\Support\Facades\DB;

/** Solo un borrador se borra: lo registrado movió stock y se anula. */
class BorrarCompra
{
    public function __invoke(Compra $compra, int $autorId): void
    {
        DB::transaction(function () use ($compra, $autorId) {
            $compra = Compra::bloquear(
                $compra->id, 'borrador', 'Una compra registrada no se edita: anúlala y vuelve a registrarla.',
            );
            Auditoria::registrar('compra.borrada', 'compra', $compra->id, $autorId, [
                'documento' => $compra->documento(), 'proveedor_id' => $compra->proveedor_id,
            ]);
            $compra->delete();
        });
    }
}
