<?php

namespace App\Http\Controllers;

use App\Actions\Caja\AbrirCaja;
use App\Actions\Caja\CerrarCaja;
use App\Actions\Caja\ListarCajas;
use App\Actions\Caja\TotalesCaja;
use App\Http\Requests\Caja\AbrirCajaRequest;
use App\Http\Requests\Caja\CierreCajaRequest;
use App\Http\Requests\Caja\ListarCajasRequest;
use App\Http\Resources\CajaResource;
use App\Models\SesionCaja;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CajaController
{
    public function __construct(private readonly TotalesCaja $totales) {}

    public function index(ListarCajasRequest $request, ListarCajas $listar): JsonResponse
    {
        $cajas = $listar($request->validated(), Pagina::de($request));

        return response()->json(['cajas' => CajaResource::collection($cajas->items()), ...Pagina::datos($cajas)]);
    }

    public function actual(Request $request): JsonResponse
    {
        $abierta = SesionCaja::whereNull('cerrada_en')->first();

        return response()->json(['caja' => $abierta === null ? null : $this->detalle($abierta, $request)]);
    }

    public function show(Request $request, SesionCaja $caja): JsonResponse
    {
        return response()->json(['caja' => $this->detalle($caja, $request)]);
    }

    public function store(AbrirCajaRequest $request, AbrirCaja $abrir): JsonResponse
    {
        $caja = $abrir((string) $request->validated('monto_inicial'), $request->user()->id);

        return response()->json(['caja' => $this->detalle($caja, $request)], 201);
    }

    public function cerrar(CierreCajaRequest $request, SesionCaja $caja, CerrarCaja $cerrar): JsonResponse
    {
        $caja = $cerrar(
            $caja, (string) $request->validated('monto_contado'), $request->validated('observacion'), $request->user()->id,
        );

        return response()->json(['caja' => $this->detalle($caja, $request)]);
    }

    /** Arqueo a ciegas: abierta, no se dice lo vendido en efectivo ni lo que debería haber. */
    private function detalle(SesionCaja $caja, Request $request): array
    {
        $caja->load(['abridor:id,nombre', 'cerrador:id,nombre']);
        $totales = ($this->totales)($caja);
        if ($caja->abierta()) {
            $totales['ventas_efectivo'] = null;
        }

        return [...(new CajaResource($caja))->toArray($request), ...$totales];
    }
}
