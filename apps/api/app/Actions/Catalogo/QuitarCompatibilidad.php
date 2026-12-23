<?php

namespace App\Actions\Catalogo;

use App\Models\Auditoria;
use App\Models\Repuesto;
use Illuminate\Support\Facades\DB;

class QuitarCompatibilidad
{
    /** El vehículo se conserva para volver a elegirlo. */
    public function __invoke(Repuesto $repuesto, int $vehiculo, int $autorId): void
    {
        DB::transaction(function () use ($repuesto, $vehiculo, $autorId) {
            if ($repuesto->vehiculos()->detach($vehiculo) > 0) {
                Auditoria::registrar('repuesto.compatibilidad_quitada', 'repuesto', $repuesto->id, $autorId, [
                    'vehiculo' => $vehiculo,
                ]);
            }
        });
    }
}
