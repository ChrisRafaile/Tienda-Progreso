<?php

namespace App\Http\Controllers;

use App\Actions\Acceso\IniciarSesion;
use App\Http\Requests\Acceso\IniciarSesionRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SesionController
{
    public function iniciar(IniciarSesionRequest $request, IniciarSesion $iniciar): JsonResponse
    {
        $datos = $request->validated();

        return response()->json($iniciar($datos['usuario'], $datos['password'], $request->ip()), 201);
    }

    public function ver(Request $request): JsonResponse
    {
        return response()->json(['usuario' => $request->user()]);
    }

    public function cerrar(Request $request): Response
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }
}
