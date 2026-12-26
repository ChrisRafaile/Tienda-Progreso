<?php

namespace App\Http\Controllers;

use App\Actions\Reportes\ExportarVentas;
use App\Actions\Reportes\ListarVentasPorDia;
use App\Actions\Reportes\Periodo;
use App\Actions\Reportes\ResumirVentas;
use App\Http\Requests\Reportes\PeriodoRequest;
use App\Support\Csv;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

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

    /** Sale según se lee, sin juntar el archivo en memoria. */
    public function csv(PeriodoRequest $request, ExportarVentas $exportar): StreamedResponse
    {
        $periodo = $this->periodo($request);

        return response()->streamDownload(function () use ($periodo, $exportar) {
            $salida = fopen('php://output', 'w');
            fwrite($salida, Csv::BOM);
            Csv::linea($salida, ExportarVentas::TITULOS);
            try {
                foreach ($exportar($periodo) as $renglon) {
                    Csv::linea($salida, $renglon);
                }
            } catch (Throwable $error) {
                // La descarga ya empezó: que el archivo cortado no pase por completo.
                report($error);
                Csv::linea($salida, ['ARCHIVO INCOMPLETO: vuelve a descargarlo']);
            }
            fclose($salida);
        }, "ventas-{$periodo->desde}-a-{$periodo->hasta}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function periodo(PeriodoRequest $request): Periodo
    {
        return new Periodo($request->validated('desde'), $request->validated('hasta'));
    }
}
