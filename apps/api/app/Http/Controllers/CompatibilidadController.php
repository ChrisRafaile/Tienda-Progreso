<?php

namespace App\Http\Controllers;

use App\Actions\Catalogo\AgregarCompatibilidad;
use App\Actions\Catalogo\QuitarCompatibilidad;
use App\Http\Requests\Catalogo\AgregarCompatibilidadRequest;
use App\Models\Repuesto;
use App\Models\Vehiculo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CompatibilidadController
{
    public function index(Repuesto $repuesto): JsonResponse
    {
        $filas = $repuesto->vehiculos()->orderByRaw(Vehiculo::ORDEN)->get();

        return response()->json(['compatibilidades' => $filas->map(fn (Vehiculo $v) => [
            'vehiculo_id' => $v->id,
            ...$v->only(['marca', 'modelo', 'motor', 'anio_desde', 'anio_hasta']),
            'nota' => $v->pivot->nota,
        ])]);
    }

    public function store(AgregarCompatibilidadRequest $request, Repuesto $repuesto, AgregarCompatibilidad $agregar): Response
    {
        $agregar($repuesto, $request->validated(), $request->user()->id);

        return response()->noContent();
    }

    public function destroy(Request $request, Repuesto $repuesto, int $vehiculo, QuitarCompatibilidad $quitar): Response
    {
        $quitar($repuesto, $vehiculo, $request->user()->id);

        return response()->noContent();
    }

    /** Para elegir el auto: solo los que tienen algún repuesto. */
    public function vehiculos(): JsonResponse
    {
        return response()->json(['vehiculos' => Vehiculo::whereIn('id', fn ($q) => $q->select('vehiculo_id')->from('compatibilidades'))
            ->orderByRaw(Vehiculo::ORDEN)->get()]);
    }
}
