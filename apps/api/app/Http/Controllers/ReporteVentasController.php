<?php

namespace App\Http\Controllers;

use App\Actions\Reportes\ListarVentasPorDia;
use App\Actions\Reportes\Periodo;
use App\Actions\Reportes\ResumirVentas;
use App\Http\Requests\Reportes\PeriodoRequest;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;

class ReporteVentasController
{
    public function resumen(PeriodoRequest $request, ResumirVentas $resumir): JsonResponse
    {
        return response()->json($resumir($this->periodo($request)));
    }

    public function porDia(PeriodoRequest $request, ListarVentasPorDia $listar): JsonResponse
    {
        // Un mes entero cabe en la primera página.
        $pagina = $listar($this->periodo($request), Pagina::de($request, 31));

        return response()->json(['dias' => $pagina->items(), ...Pagina::datos($pagina)]);
    }

    private function periodo(PeriodoRequest $request): Periodo
    {
        return new Periodo($request->validated('desde'), $request->validated('hasta'));
    }
}
