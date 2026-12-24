<?php

namespace App\Http\Controllers;

use App\Actions\Inventario\Kardex;
use App\Http\Requests\Inventario\KardexRequest;
use App\Http\Resources\MovimientoResource;
use App\Models\Repuesto;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;

class KardexController
{
    public function __invoke(KardexRequest $request, Repuesto $repuesto, Kardex $kardex): JsonResponse
    {
        $pagina = $kardex($repuesto, array_filter($request->validated()), Pagina::de($request, 10));

        return response()->json([
            'movimientos' => MovimientoResource::collection($pagina->items()),
            ...Pagina::datos($pagina),
        ]);
    }
}
