<?php

namespace App\Http\Controllers;

use App\Actions\Catalogo\EnlazarEquivalente;
use App\Actions\Catalogo\QuitarEquivalente;
use App\Http\Requests\Catalogo\EnlazarEquivalenteRequest;
use App\Http\Resources\RepuestoResource;
use App\Models\Repuesto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class EquivalenciaController
{
    public function index(Repuesto $repuesto): JsonResponse
    {
        return response()->json(['equivalentes' => RepuestoResource::collection($repuesto->equivalentes())]);
    }

    public function store(EnlazarEquivalenteRequest $request, Repuesto $repuesto, EnlazarEquivalente $enlazar): Response
    {
        $enlazar($repuesto, $request->integer('repuesto_id'), $request->user()->id);

        return response()->noContent();
    }

    public function destroy(Request $request, Repuesto $repuesto, int $otro, QuitarEquivalente $quitar): Response
    {
        $quitar($repuesto, $otro, $request->user()->id);

        return response()->noContent();
    }
}
