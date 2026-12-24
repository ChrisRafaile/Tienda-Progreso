<?php

namespace App\Http\Controllers;

use App\Actions\Compras\HistorialCostos;
use App\Http\Resources\CostoResource;
use App\Models\Repuesto;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HistorialCostosController
{
    public function __invoke(Request $request, Repuesto $repuesto, HistorialCostos $historial): JsonResponse
    {
        $pagina = $historial($repuesto, Pagina::de($request, 10));

        return response()->json([
            'costos' => CostoResource::collection($pagina->items()),
            ...Pagina::datos($pagina),
        ]);
    }
}
