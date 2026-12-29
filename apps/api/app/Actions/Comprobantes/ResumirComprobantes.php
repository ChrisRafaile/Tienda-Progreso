<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/** Lo que pide atención ante SUNAT: lo que falta enviar y lo que rechazó. */
class ResumirComprobantes
{
    /** @return array{pendientes: int, pendiente_desde: ?string, rechazados: int} */
    public function __invoke(): array
    {
        $pendientes = Comprobante::delAmbiente()->where('estado_sunat', 'pendiente')->toBase()
            ->selectRaw('count(*) as cuantos, min(emitido_en) as desde')->first();
        // Ni una nota ya reemplazada ni una venta rechazada y luego anulada tienen algo que corregir.
        $rechazados = Comprobante::delAmbiente()->where('estado_sunat', 'rechazado')->whereDoesntHave('reemplazo')->where(
            fn (Builder $q) => $q->where('tipo', '07')->orWhereHas('venta', fn (Builder $v) => $v->where('estado', 'completada')),
        )->count();

        return [
            'pendientes' => (int) $pendientes->cuantos,
            'pendiente_desde' => $pendientes->desde ? CarbonImmutable::parse($pendientes->desde)->utc()->toIso8601String() : null,
            'rechazados' => $rechazados,
        ];
    }
}
