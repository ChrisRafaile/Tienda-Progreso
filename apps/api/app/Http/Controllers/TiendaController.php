<?php

namespace App\Http\Controllers;

use App\Actions\Tienda\GuardarTienda;
use App\Http\Requests\Tienda\GuardarTiendaRequest;
use App\Models\ConfiguracionEmpresa;
use Illuminate\Http\JsonResponse;

class TiendaController
{
    public function show(): JsonResponse
    {
        return response()->json(['tienda' => ConfiguracionEmpresa::find(1), 'ambiente' => config('negocio.sunat_ambiente')]);
    }

    public function update(GuardarTiendaRequest $request, GuardarTienda $guardar): JsonResponse
    {
        return response()->json(['tienda' => $guardar($request->validated(), $request->user()->id)]);
    }
}
