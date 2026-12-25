<?php

namespace App\Http\Controllers;

use App\Actions\Caja\RegistrarMovimientoCaja;
use App\Http\Requests\Caja\MovimientoCajaRequest;
use App\Models\MovimientoCaja;
use App\Models\SesionCaja;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MovimientoCajaController
{
    public function index(Request $request, SesionCaja $caja): JsonResponse
    {
        $pagina = Pagina::de($request);
        $movimientos = $caja->movimientos()->with('usuario:id,nombre')->orderByDesc('id')
            ->paginate($pagina->tamano, ['*'], 'page', $pagina->numero);

        return response()->json([
            'movimientos' => collect($movimientos->items())->map(fn (MovimientoCaja $m) => $this->fila($m)),
            ...Pagina::datos($movimientos),
        ]);
    }

    public function store(MovimientoCajaRequest $request, SesionCaja $caja, RegistrarMovimientoCaja $registrar): JsonResponse
    {
        $movimiento = $registrar($caja, $request->validated(), $request->user()->id);

        return response()->json(['movimiento' => $this->fila($movimiento->refresh())], 201);
    }

    private function fila(MovimientoCaja $m): array
    {
        return [
            'id' => $m->id,
            'fecha' => $m->created_at->toIso8601String(),
            'tipo' => $m->tipo,
            'monto' => $m->monto,
            'motivo' => $m->motivo,
            'usuario' => $m->usuario->nombre,
        ];
    }
}
