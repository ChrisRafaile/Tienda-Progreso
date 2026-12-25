<?php

namespace App\Http\Controllers;

use App\Actions\Tienda\GuardarSeries;
use App\Actions\Tienda\VerSeries;
use App\Http\Requests\Tienda\GuardarSeriesRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SerieController
{
    public function index(Request $request, VerSeries $ver): JsonResponse
    {
        // Sin pedir uno, el que está en uso.
        $pedido = $request->query('ambiente');
        $ambiente = in_array($pedido, ['beta', 'produccion'], true) ? $pedido : config('negocio.sunat_ambiente');

        return response()->json(['ambiente' => $ambiente, 'series' => $ver($ambiente)]);
    }

    public function update(GuardarSeriesRequest $request, GuardarSeries $guardar): JsonResponse
    {
        $datos = $request->validated();
        $ambiente = $datos['ambiente'];
        unset($datos['ambiente']);

        return response()->json(['ambiente' => $ambiente, 'series' => $guardar($ambiente, $datos, $request->user()->id)]);
    }
}
