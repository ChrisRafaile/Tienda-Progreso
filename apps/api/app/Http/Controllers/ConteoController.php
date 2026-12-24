<?php

namespace App\Http\Controllers;

use App\Actions\Inventario\AvanceConteo;
use App\Actions\Inventario\FichaConteo;
use App\Actions\Inventario\RegistrarConteo;
use App\Http\Requests\Inventario\ConteoRequest;
use App\Models\Repuesto;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConteoController
{
    public function index(Request $request, AvanceConteo $avance): JsonResponse
    {
        return response()->json($avance(Pagina::de($request)));
    }

    public function show(Request $request, Repuesto $repuesto, FichaConteo $ficha): JsonResponse
    {
        return response()->json($ficha($repuesto, $request->user()));
    }

    public function store(ConteoRequest $request, Repuesto $repuesto, RegistrarConteo $contar, FichaConteo $ficha): JsonResponse
    {
        $costo = $request->validated('costo_unitario');
        $contar(
            $repuesto,
            (string) $request->validated('cantidad'),
            $costo === null ? null : (string) $costo,
            $request->user()->id,
        );

        return response()->json($ficha($repuesto, $request->user()), 201);
    }
}
