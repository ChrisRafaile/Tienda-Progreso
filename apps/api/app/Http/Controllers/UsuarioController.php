<?php

namespace App\Http\Controllers;

use App\Actions\Acceso\ActualizarUsuario;
use App\Actions\Acceso\CrearUsuario;
use App\Http\Requests\Acceso\ActualizarUsuarioRequest;
use App\Http\Requests\Acceso\CrearUsuarioRequest;
use App\Models\Usuario;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UsuarioController
{
    public function index(Request $request): JsonResponse
    {
        $pedida = Pagina::de($request);
        $pagina = Usuario::orderBy('nombre')->orderBy('id')->paginate($pedida->tamano, ['*'], 'page', $pedida->numero);

        return response()->json(['usuarios' => $pagina->items(), ...Pagina::datos($pagina)]);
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
