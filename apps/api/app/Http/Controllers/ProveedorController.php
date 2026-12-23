<?php

namespace App\Http\Controllers;

use App\Actions\Compras\BuscarProveedores;
use App\Actions\Compras\GuardarProveedor;
use App\Http\Requests\Compras\GuardarProveedorRequest;
use App\Models\Proveedor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProveedorController
{
    public function index(Request $request, BuscarProveedores $buscar): JsonResponse
    {
        $texto = $request->query('q');
        $pagina = $buscar(
            is_string($texto) ? trim(mb_substr($texto, 0, 80)) : '',
            $request->boolean('inactivos'),
            max(1, min($request->integer('pagina', 1), 100000)),
        );

        return response()->json([
            'proveedores' => $pagina->items(),
            'total' => $pagina->total(),
            'pagina' => $pagina->currentPage(),
            'por_pagina' => $pagina->perPage(),
        ]);
    }

    public function show(Proveedor $proveedor): JsonResponse
    {
        return response()->json(['proveedor' => $proveedor]);
    }

    public function store(GuardarProveedorRequest $request, GuardarProveedor $guardar): JsonResponse
    {
        return response()->json(['proveedor' => $guardar(null, $request->validated(), $request->user()->id)], 201);
    }

    public function update(GuardarProveedorRequest $request, Proveedor $proveedor, GuardarProveedor $guardar): JsonResponse
    {
        return response()->json(['proveedor' => $guardar($proveedor, $request->validated(), $request->user()->id)]);
    }
}
