<?php

namespace App\Actions\Catalogo;

use App\Models\Auditoria;
use App\Models\Repuesto;
use App\Models\Vehiculo;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AgregarCompatibilidad
{
    public function __invoke(Repuesto $repuesto, array $datos, int $autorId): void
    {
        DB::transaction(function () use ($repuesto, $datos, $autorId) {
            $vehiculo = Vehiculo::igualOCrear(Arr::except($datos, 'nota'));

            $nueva = DB::table('compatibilidades')->insertOrIgnore([
                'repuesto_id' => $repuesto->id,
                'vehiculo_id' => $vehiculo->id,
                'nota' => $datos['nota'] ?? null,
            ]);
            if ($nueva === 0) {
                throw ValidationException::withMessages(['vehiculo' => 'Ese vehículo ya está en la lista.']);
            }
            Auditoria::registrar('repuesto.compatibilidad_agregada', 'repuesto', $repuesto->id, $autorId, [
                'vehiculo' => $vehiculo->id,
            ]);
        });
    }
}
