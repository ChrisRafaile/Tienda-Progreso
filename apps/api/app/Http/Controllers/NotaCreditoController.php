<?php

namespace App\Http\Controllers;

use App\Actions\Comprobantes\EmitirNotaCredito;
use App\Http\Requests\Ventas\EmitirNotaCreditoRequest;
use App\Http\Resources\NotaCreditoResource;
use App\Models\Venta;
use Illuminate\Http\JsonResponse;

class NotaCreditoController
{
    public function store(EmitirNotaCreditoRequest $request, Venta $venta, EmitirNotaCredito $emitir): JsonResponse
    {
        $nota = $emitir($venta, $request->validated(), $request->user()->id);

        return response()->json(['nota' => new NotaCreditoResource($nota)], 201);
    }
}
