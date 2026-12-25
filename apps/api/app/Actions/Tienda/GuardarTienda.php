<?php

namespace App\Actions\Tienda;

use App\Models\Auditoria;
use App\Models\ConfiguracionEmpresa;
use Illuminate\Support\Facades\DB;

class GuardarTienda
{
    public function __invoke(array $datos, int $autorId): ConfiguracionEmpresa
    {
        return DB::transaction(function () use ($datos, $autorId) {
            $tienda = ConfiguracionEmpresa::find(1) ?? new ConfiguracionEmpresa(['id' => 1]);
            $nueva = ! $tienda->exists;
            $tienda->fill($datos)->save();

            $campos = array_keys($nueva ? $datos : $tienda->getChanges());
            if ($campos !== []) {
                Auditoria::registrar('tienda.guardada', 'tienda', 1, $autorId, ['campos' => $campos]);
            }

            return $tienda;
        });
    }
}
