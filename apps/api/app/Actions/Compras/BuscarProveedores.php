<?php

namespace App\Actions\Compras;

use App\Models\Proveedor;
use App\Support\Palabras;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

/** Por el comienzo del RUC, o por palabras de la razón social o el nombre comercial. */
class BuscarProveedores
{
    private const POR_PAGINA = 25;

    public function __invoke(string $texto, bool $inactivos, int $pagina): LengthAwarePaginator
    {
        $consulta = Proveedor::query();

        if (! $inactivos) {
            $consulta->where('activo', true);
        }
        if ($texto !== '') {
            $this->filtrar($consulta, $texto);
        }

        return $consulta->orderByRaw('lower(coalesce(nombre_comercial, razon_social))')->orderBy('id')
            ->paginate(self::POR_PAGINA, ['*'], 'pagina', $pagina);
    }

    private function filtrar(Builder $consulta, string $texto): void
    {
        $consulta->where(function (Builder $alguna) use ($texto) {
            $alguna->where(function (Builder $todas) use ($texto) {
                foreach (Palabras::patrones($texto) as $patron) {
                    $todas->where(fn (Builder $una) => $una->whereRaw(Palabras::en('razon_social'), [$patron])
                        ->orWhereRaw(Palabras::en('nombre_comercial'), [$patron]));
                }
            });
            if (preg_match('/^\d+$/', $texto) === 1) {
                $alguna->orWhere('ruc', 'like', "{$texto}%");
            }
        });
    }
}
