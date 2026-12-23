<?php

namespace App\Http\Controllers;

use App\Actions\Compras\AnularCompra;
use App\Actions\Compras\BorrarCompra;
use App\Actions\Compras\BuscarCompras;
use App\Actions\Compras\GuardarCompra;
use App\Actions\Compras\RegistrarCompra;
use App\Http\Requests\Compras\AnulacionRequest;
use App\Http\Requests\Compras\GuardarCompraRequest;
use App\Http\Requests\Compras\RegistrarCompraRequest;
use App\Http\Resources\CompraResource;
use App\Http\Resources\IngresoResource;
use App\Models\Compra;
use App\Models\MovimientoStock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CompraController
{
    public function index(Request $request, BuscarCompras $buscar): JsonResponse
    {
        $texto = $request->query('q');
        $estado = $request->query('estado');
        $pagina = $buscar(
            is_string($texto) ? trim(mb_substr($texto, 0, 80)) : '',
            in_array($estado, ['borrador', 'registrada', 'anulada'], true) ? $estado : '',
            max(1, min($request->integer('pagina', 1), 100000)),
        );

        return response()->json([
            'compras' => CompraResource::collection($pagina->items()),
            'total' => $pagina->total(),
            'pagina' => $pagina->currentPage(),
            'por_pagina' => $pagina->perPage(),
        ]);
    }

    public function show(Compra $compra): JsonResponse
    {
        return $this->ficha($compra);
    }

    public function store(GuardarCompraRequest $request, GuardarCompra $guardar): JsonResponse
    {
        return $this->ficha($guardar(null, $request->validated(), $request->user()->id), 201);
    }

    public function update(GuardarCompraRequest $request, Compra $compra, GuardarCompra $guardar): JsonResponse
    {
        return $this->ficha($guardar($compra, $request->validated(), $request->user()->id));
    }

    public function destroy(Request $request, Compra $compra, BorrarCompra $borrar): Response
    {
        $borrar($compra, $request->user()->id);

        return response()->noContent();
    }

    public function registrar(RegistrarCompraRequest $request, Compra $compra, RegistrarCompra $registrar): JsonResponse
    {
        return $this->ficha($registrar($compra, $request->validated(), $request->user()->id));
    }

    public function anular(AnulacionRequest $request, Compra $compra, AnularCompra $anular): JsonResponse
    {
        return $this->ficha($anular($compra, $request->validated('motivo'), $request->user()->id));
    }

    /** La compra con sus líneas y, si es borrador, los ingresos rápidos que habrá que decidir. */
    private function ficha(Compra $compra, int $estado = 200): JsonResponse
    {
        $compra->load(['proveedor', 'detalles.repuesto']);
        $pendientes = $compra->estado === 'borrador'
            ? MovimientoStock::porRegularizar()->whereIn('repuesto_id', $compra->detalles->pluck('repuesto_id'))
                ->with(['repuesto', 'usuario'])->orderBy('id')->get()
            : collect();

        return response()->json([
            'compra' => new CompraResource($compra),
            'ingresos_pendientes' => IngresoResource::collection($pendientes),
        ], $estado);
    }
}
