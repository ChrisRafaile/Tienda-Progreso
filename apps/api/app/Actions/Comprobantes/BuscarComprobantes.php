<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use App\Support\DiaLima;
use App\Support\Pagina;
use App\Support\Palabras;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/** Lo emitido en el ambiente en uso, lo más reciente primero. El XML y la constancia no se cargan. */
class BuscarComprobantes
{
    private const COLUMNAS = [
        'id', 'venta_id', 'referencia_id', 'reemplaza_id', 'tipo', 'serie', 'numero', 'emitido_en', 'cliente_documento', 'cliente_nombre',
        'total', 'estado_sunat', 'cdr_codigo', 'cdr_descripcion',
    ];

    /** Cuatro caracteres con algún dígito, y el número tras el guion: «F001», «bc01-12». */
    private const SERIE = '/^(?=[A-Z]*[0-9])([FB][A-Z0-9]{3})(?:-([0-9]{0,12}))?$/';

    /** `$filtros` puede llevar `desde` y `hasta` (días de Lima), `tipo`, `estado` y `q`. */
    public function __invoke(array $filtros, Pagina $pagina): LengthAwarePaginator
    {
        $consulta = Comprobante::delAmbiente()->select(self::COLUMNAS)
            ->selectRaw('(xml_firmado is not null or xml_path is not null) as tiene_xml')
            ->selectRaw('(cdr_zip is not null or cdr_path is not null) as tiene_cdr')
            ->with(['venta:id,estado', 'referencia:id,serie,numero', 'reemplaza:id,serie,numero', 'reemplazo:id,reemplaza_id,serie,numero']);
        $this->filtrar($consulta, $filtros);

        return $consulta->orderByDesc('emitido_en')->orderByDesc('id')
            ->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);
    }

    private function filtrar(Builder $consulta, array $filtros): void
    {
        $consulta
            ->when($filtros['desde'] ?? null, fn (Builder $q, $dia) => $q->where('emitido_en', '>=', DiaLima::inicio($dia)))
            ->when($filtros['hasta'] ?? null, fn (Builder $q, $dia) => $q->where('emitido_en', '<', DiaLima::fin($dia)))
            ->when($filtros['tipo'] ?? null, fn (Builder $q, $tipo) => $q->where('tipo', $tipo))
            ->when($filtros['estado'] ?? null, fn (Builder $q, $estado) => $q->where('estado_sunat', $estado))
            ->when(trim($filtros['q'] ?? ''), fn (Builder $q, $texto) => $this->buscar($q, $texto));
    }

    /** Por serie y número, por el número o el comienzo del documento, o por palabras del nombre. */
    private function buscar(Builder $consulta, string $texto): void
    {
        if (preg_match(self::SERIE, Str::upper($texto), $partes) === 1) {
            $consulta->where('serie', $partes[1])
                ->when($partes[2] ?? '', fn (Builder $q, $numero) => $q->where('numero', (int) $numero));

            return;
        }
        $consulta->where(function (Builder $alguna) use ($texto) {
            if (preg_match('/^[0-9]+$/', $texto) === 1) {
                $alguna->where('cliente_documento', 'like', "{$texto}%")
                    ->when(strlen($texto) <= 12, fn (Builder $q) => $q->orWhere('numero', (int) $texto));

                return;
            }
            $alguna->where(function (Builder $todas) use ($texto) {
                foreach (Palabras::patrones($texto) as $patron) {
                    $todas->whereRaw(Palabras::en('cliente_nombre'), [$patron]);
                }
            });
            // Un pasaporte o carné de extranjería lleva letras y algún dígito.
            if (preg_match('/^[A-Za-z]*[0-9][A-Za-z0-9]*$/', $texto) === 1) {
                $alguna->orWhere('cliente_documento', 'like', Str::upper($texto).'%');
            }
        });
    }
}
