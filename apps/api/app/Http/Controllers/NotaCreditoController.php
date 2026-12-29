<?php

namespace App\Http\Controllers;

use App\Actions\Comprobantes\EmitirNotaCredito;
use App\Actions\Comprobantes\ReemitirNotaCredito;
use App\Http\Requests\Ventas\EmitirNotaCreditoRequest;
use App\Http\Resources\NotaCreditoResource;
use App\Models\Comprobante;
use App\Models\Venta;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotaCreditoController
{
    public function store(EmitirNotaCreditoRequest $request, Venta $venta, EmitirNotaCredito $emitir): JsonResponse
    {
        $nota = $emitir($venta, $request->validated(), $request->user()->id);

        return response()->json(['nota' => new NotaCreditoResource($nota)], 201);
    }

    /** En lugar de una que SUNAT rechazó. */
    public function reemitir(Request $request, Comprobante $comprobante, ReemitirNotaCredito $reemitir): JsonResponse
    {
        $nota = $reemitir($comprobante, $request->user()->id);

        return response()->json(['nota' => new NotaCreditoResource($nota)], 201);
    }
}
