<?php

namespace App\Actions\Comprobantes;

use App\Models\Cliente;
use App\Support\Pagina;
use App\Support\Palabras;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/** Por el comienzo del documento, o por palabras del nombre. */
class BuscarClientes
{
    public function __invoke(string $texto, Pagina $pagina): LengthAwarePaginator
    {
        $consulta = Cliente::query();

        if ($texto !== '') {
            $this->filtrar($consulta, $texto);
        }

        return $consulta->orderByRaw('lower(nombre)')->orderBy('id')
            ->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);
    }

    private function filtrar(Builder $consulta, string $texto): void
    {
        $consulta->where(function (Builder $alguna) use ($texto) {
            $alguna->where(function (Builder $todas) use ($texto) {
                foreach (Palabras::patrones($texto) as $patron) {
                    $todas->whereRaw(Palabras::en('nombre'), [$patron]);
                }
            });
            if (preg_match('/^[A-Za-z0-9]+$/', $texto) === 1) {
                $alguna->orWhere('numero_documento', 'like', Str::upper($texto).'%');
            }
        });
    }
}
