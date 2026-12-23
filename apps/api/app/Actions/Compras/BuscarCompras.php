<?php

namespace App\Actions\Compras;

use App\Models\Compra;
use App\Support\Palabras;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/** Por proveedor o por el número del documento, las más recientes primero. */
class BuscarCompras
{
    private const POR_PAGINA = 25;

    public function __invoke(string $texto, string $estado, int $pagina): LengthAwarePaginator
    {
        $consulta = Compra::with('proveedor');

        if ($estado !== '') {
            $consulta->where('estado', $estado);
        }
        if ($texto !== '') {
            $this->filtrar($consulta, $texto);
        }

        return $consulta->orderByDesc('fecha_emision')->orderByDesc('id')
            ->paginate(self::POR_PAGINA, ['*'], 'pagina', $pagina);
    }

    private function filtrar(Builder $consulta, string $texto): void
    {
        // Los números se guardan sin ceros a la izquierda: «F001-000123» es «F001-123».
        $documento = preg_replace('/-0+(?=\d)/', '-', Str::upper($texto));

        $consulta->where(function (Builder $alguna) use ($texto, $documento) {
            $alguna->whereHas('proveedor', function (Builder $proveedor) use ($texto) {
                foreach (Palabras::patrones($texto) as $patron) {
                    $proveedor->where(fn (Builder $una) => $una->whereRaw(Palabras::en('razon_social'), [$patron])
                        ->orWhereRaw(Palabras::en('nombre_comercial'), [$patron]));
                }
            })->orWhereRaw("upper(serie || '-' || numero) like ?", [addcslashes($documento, '%_\\').'%']);
        });
    }
}
