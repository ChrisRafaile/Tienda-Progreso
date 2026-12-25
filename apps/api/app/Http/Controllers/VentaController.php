<?php

namespace App\Http\Controllers;

use App\Actions\Ventas\AnularVenta;
use App\Actions\Ventas\BuscarVentas;
use App\Actions\Ventas\RegistrarVenta;
use App\Http\Requests\Compras\AnulacionRequest;
use App\Http\Requests\Ventas\ListarVentasRequest;
use App\Http\Requests\Ventas\RegistrarVentaRequest;
use App\Http\Resources\VentaResource;
use App\Models\Venta;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;

class VentaController
{
    public function index(ListarVentasRequest $request, BuscarVentas $buscar): JsonResponse
    {
        $ventas = $buscar(array_filter($request->validated()), Pagina::de($request));

        return response()->json([
            'ventas' => collect($ventas->items())->map(fn (Venta $v) => [
                'id' => $v->id,
                'fecha' => $v->created_at->toIso8601String(),
                'caja_id' => $v->sesion_caja_id,
                'vendedor' => $v->vendedor->nombre,
                'total' => $v->total,
                'estado' => $v->estado,
                'medios' => $v->pagos->pluck('medio'),
            ]),
            ...Pagina::datos($ventas),
        ]);
    }

    public function show(Venta $venta): JsonResponse
    {
        return response()->json(['venta' => $this->detalle($venta)]);
    }

    public function store(RegistrarVentaRequest $request, RegistrarVenta $registrar): JsonResponse
    {
        [$venta, $vuelto] = $registrar($request->validated(), $request->user());

        return response()->json(['venta' => $this->detalle($venta), 'vuelto' => $vuelto], 201);
    }

    public function anular(AnulacionRequest $request, Venta $venta, AnularVenta $anular): JsonResponse
    {
        $venta = $anular($venta, $request->validated('motivo'), $request->user()->id);

        return response()->json(['venta' => $this->detalle($venta)]);
    }

    private function detalle(Venta $venta): VentaResource
    {
        return new VentaResource($venta->load(['vendedor:id,nombre', 'detalles.repuesto:id,sku', 'pagos']));
    }
}
