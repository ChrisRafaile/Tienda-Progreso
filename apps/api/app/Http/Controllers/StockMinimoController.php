<?php

namespace App\Http\Controllers;

use App\Actions\Inventario\ListarBajoMinimo;
use App\Http\Requests\Inventario\StockMinimoRequest;
use App\Http\Resources\BajoMinimoResource;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;

class StockMinimoController
{
    public function __invoke(StockMinimoRequest $request, ListarBajoMinimo $listar): JsonResponse
    {
        ['filas' => $filas, 'agotados' => $agotados] = $listar($request->validated(), Pagina::de($request));

        return response()->json([
            'repuestos' => BajoMinimoResource::collection($filas->items()),
            'agotados' => $agotados,
            ...Pagina::datos($filas),
        ]);
    }
}
