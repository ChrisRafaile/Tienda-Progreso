<?php

namespace App\Http\Controllers;

use App\Actions\Compras\AnularIngresoRapido;
use App\Actions\Compras\RegistrarIngresoRapido;
use App\Http\Requests\Compras\AnulacionRequest;
use App\Http\Requests\Compras\IngresoRapidoRequest;
use App\Http\Resources\IngresoResource;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IngresoRapidoController
{
    /** Los que esperan factura, primero los más antiguos. */
    public function index(Request $request): JsonResponse
    {
        $pedida = Pagina::de($request);
        $pagina = MovimientoStock::porRegularizar()->with(['repuesto', 'usuario'])->orderBy('id')
            ->paginate($pedida->tamano, ['*'], 'page', $pedida->numero);

        return response()->json([
            'ingresos' => IngresoResource::collection($pagina->items()),
            ...Pagina::datos($pagina),
        ]);
    }

    public function store(IngresoRapidoRequest $request, Repuesto $repuesto, RegistrarIngresoRapido $registrar): JsonResponse
    {
        $ingreso = $registrar($repuesto, $request->validated(), $request->user()->id);

        return response()->json([
            'ingreso' => new IngresoResource($ingreso),
            'stock_actual' => $ingreso->stock_resultante,
        ], 201);
    }

    public function anular(AnulacionRequest $request, MovimientoStock $ingreso, AnularIngresoRapido $anular): JsonResponse
    {
        abort_unless($ingreso->tipo === 'ingreso_rapido', 404);
        $anulacion = $anular($ingreso, $request->validated('motivo'), $request->user()->id);

        return response()->json(['stock_actual' => $anulacion->stock_resultante], 201);
    }
}
