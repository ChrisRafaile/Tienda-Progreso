<?php

namespace App\Http\Controllers;

use App\Actions\Reportes\ListarMasVendidos;
use App\Actions\Reportes\Periodo;
use App\Actions\Reportes\ResumirMargen;
use App\Http\Requests\Reportes\MargenRequest;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;

class ReporteMargenController
{
    public function resumen(MargenRequest $request, ResumirMargen $resumir): JsonResponse
    {
        return response()->json($resumir($this->periodo($request), $request->validated()));
    }

    public function productos(MargenRequest $request, ListarMasVendidos $listar): JsonResponse
    {
        $pagina = $listar($this->periodo($request), $request->validated(), Pagina::de($request));

        return response()->json(['filas' => $pagina->items(), ...Pagina::datos($pagina)]);
    }

    private function periodo(MargenRequest $request): Periodo
    {
        return new Periodo($request->validated('desde'), $request->validated('hasta'));
    }
}
