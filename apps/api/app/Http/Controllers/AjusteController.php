<?php

namespace App\Http\Controllers;

use App\Actions\Inventario\RegistrarAjuste;
use App\Http\Requests\Inventario\AjusteRequest;
use App\Models\Repuesto;
use Illuminate\Http\JsonResponse;

class AjusteController
{
    public function __invoke(AjusteRequest $request, Repuesto $repuesto, RegistrarAjuste $registrar): JsonResponse
    {
        $ajuste = $registrar($repuesto, $request->validated(), $request->user()->id);

        return response()->json(['stock_actual' => $ajuste->stock_resultante], 201);
    }
}
