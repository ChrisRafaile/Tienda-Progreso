<?php

namespace App\Http\Controllers;

use App\Actions\Compras\HistorialCostos;
use App\Http\Resources\CostoResource;
use App\Models\Repuesto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HistorialCostosController
{
    public function __invoke(Request $request, Repuesto $repuesto, HistorialCostos $historial): JsonResponse
    {
        $pagina = $historial($repuesto, max(1, min($request->integer('pagina', 1), 100000)));

        return response()->json([
            'costos' => CostoResource::collection($pagina->items()),
            'total' => $pagina->total(),
            'pagina' => $pagina->currentPage(),
            'por_pagina' => $pagina->perPage(),
        ]);
    }
}
