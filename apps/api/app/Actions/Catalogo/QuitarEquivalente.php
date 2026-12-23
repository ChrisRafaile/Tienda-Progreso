<?php

namespace App\Actions\Catalogo;

use App\Models\Auditoria;
use App\Models\Repuesto;
use Illuminate\Support\Facades\DB;

class QuitarEquivalente
{
    /** Quitar un enlace que ya no está no es un error: el resultado es el pedido. */
    public function __invoke(Repuesto $repuesto, int $otro, int $autorId): void
    {
        DB::transaction(function () use ($repuesto, $otro, $autorId) {
            if (DB::table('equivalencias')->where(Repuesto::parEquivalente($repuesto->id, $otro))->delete() > 0) {
                Auditoria::registrar('repuesto.equivalencia_quitada', 'repuesto', $repuesto->id, $autorId, ['con' => $otro]);
            }
        });
    }
}
