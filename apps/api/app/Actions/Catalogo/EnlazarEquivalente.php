<?php

namespace App\Actions\Catalogo;

use App\Models\Auditoria;
use App\Models\Repuesto;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EnlazarEquivalente
{
    public function __invoke(Repuesto $repuesto, int $otro, int $autorId): void
    {
        DB::transaction(function () use ($repuesto, $otro, $autorId) {
            // La clave primaria decide, así dos peticiones a la vez no se pisan.
            if (DB::table('equivalencias')->insertOrIgnore(Repuesto::parEquivalente($repuesto->id, $otro)) === 0) {
                throw ValidationException::withMessages(['repuesto_id' => 'Esos dos repuestos ya están enlazados.']);
            }
            Auditoria::registrar('repuesto.equivalencia_agregada', 'repuesto', $repuesto->id, $autorId, ['con' => $otro]);
        });
    }
}
