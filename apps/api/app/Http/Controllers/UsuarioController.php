<?php

namespace App\Http\Controllers;

use App\Actions\Acceso\ActualizarUsuario;
use App\Actions\Acceso\CrearUsuario;
use App\Http\Requests\Acceso\ActualizarUsuarioRequest;
use App\Http\Requests\Acceso\CrearUsuarioRequest;
use App\Models\Usuario;
use Illuminate\Http\JsonResponse;

class UsuarioController
{
    public function index(): JsonResponse
    {
        return response()->json(['usuarios' => Usuario::orderBy('nombre')->get()]);
    }

    public function store(CrearUsuarioRequest $request, CrearUsuario $crear): JsonResponse
    {
        return response()->json(['usuario' => $crear($request->validated(), $request->user()->id)], 201);
    }

    public function update(ActualizarUsuarioRequest $request, Usuario $usuario, ActualizarUsuario $actualizar): JsonResponse
    {
        return response()->json(['usuario' => $actualizar($usuario, $request->validated(), $request->user())]);
    }
}
