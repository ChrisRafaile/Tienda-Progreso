<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use App\Support\AlmacenSunat;
use Illuminate\Database\Eloquent\Builder;

/** Una pasada de la cola: los envíos que ya tocan y los archivos que faltan, del más antiguo al más nuevo. */
class EnviarPendientes
{
    public function __construct(
        private readonly EnviarComprobante $enviar,
        private readonly AlmacenSunat $almacen,
    ) {}

    /** @return int cuántos comprobantes se atendieron */
    public function __invoke(int $limite = 20): int
    {
        // Por separado: unas subidas que fallan no deben quitarles el turno a los envíos.
        $ids = [
            ...(EnviarComprobante::configurado() ? $this->primeros(Comprobante::listosParaEnviar(), $limite) : []),
            ...($this->almacen->configurado() ? $this->primeros(Comprobante::respondidos(), $limite) : []),
        ];
        foreach ($ids as $id) {
            ($this->enviar)($id);
        }

        return count($ids);
    }

    private function primeros(Builder $consulta, int $limite): array
    {
        return $consulta->orderBy('id')->limit($limite)->pluck('id')->all();
    }
}
