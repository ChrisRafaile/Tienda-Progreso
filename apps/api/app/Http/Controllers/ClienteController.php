<?php

namespace App\Http\Controllers;

use App\Actions\Comprobantes\BuscarClientes;
use App\Actions\Comprobantes\GuardarCliente;
use App\Http\Requests\Comprobantes\GuardarClienteRequest;
use App\Models\Cliente;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClienteController
{
    public function index(Request $request, BuscarClientes $buscar): JsonResponse
    {
        $texto = $request->query('q');
        $pagina = $buscar(is_string($texto) ? trim(mb_substr($texto, 0, 80)) : '', Pagina::de($request));

        return response()->json(['clientes' => $pagina->items(), ...Pagina::datos($pagina)]);
    }

    public function show(Cliente $cliente): JsonResponse
    {
        return response()->json(['cliente' => $cliente]);
    }

    public function store(GuardarClienteRequest $request, GuardarCliente $guardar): JsonResponse
    {
        return response()->json(['cliente' => $guardar(null, $request->validated(), $request->user()->id)], 201);
    }

    public function update(GuardarClienteRequest $request, Cliente $cliente, GuardarCliente $guardar): JsonResponse
    {
        return response()->json(['cliente' => $guardar($cliente, $request->validated(), $request->user()->id)]);
    }
}
