<?php

namespace App\Http\Controllers;

use App\Actions\Catalogo\BuscarRepuestos;
use App\Actions\Catalogo\GuardarRepuesto;
use App\Http\Requests\Catalogo\BuscarRepuestosRequest;
use App\Http\Requests\Catalogo\GuardarRepuestoRequest;
use App\Http\Resources\RepuestoResource;
use App\Models\Categoria;
use App\Models\Marca;
use App\Models\Repuesto;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;

class RepuestoController
{
    public function index(BuscarRepuestosRequest $request, BuscarRepuestos $buscar): JsonResponse
    {
        $texto = $request->query('q');
        $pagina = $buscar(
            is_string($texto) ? mb_substr($texto, 0, 80) : '',
            $request->boolean('inactivos'),
            Pagina::de($request),
            $request->validated(),
        );

        return response()->json([
            'repuestos' => RepuestoResource::collection($pagina->items()),
            ...Pagina::datos($pagina),
        ]);
    }

    public function show(Repuesto $repuesto): JsonResponse
    {
        return response()->json(['repuesto' => new RepuestoResource($repuesto)]);
    }

    public function store(GuardarRepuestoRequest $request, GuardarRepuesto $guardar): JsonResponse
    {
        $repuesto = $guardar(null, $request->validated(), $request->user()->id);

        return response()->json(['repuesto' => new RepuestoResource($repuesto)], 201);
    }

    public function update(GuardarRepuestoRequest $request, Repuesto $repuesto, GuardarRepuesto $guardar): JsonResponse
    {
        $repuesto = $guardar($repuesto, $request->validated(), $request->user()->id);

        return response()->json(['repuesto' => new RepuestoResource($repuesto)]);
    }

    /** Para autocompletar el formulario. Una marca o categoría nueva se crea al guardar. */
    public function opciones(): JsonResponse
    {
        return response()->json([
            'marcas' => Marca::orderBy('nombre')->pluck('nombre'),
            'categorias' => Categoria::orderBy('nombre')->pluck('nombre'),
        ]);
    }
}
