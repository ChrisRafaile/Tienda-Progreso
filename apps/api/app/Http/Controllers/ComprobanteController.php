<?php

namespace App\Http\Controllers;

use App\Actions\Comprobantes\BuscarComprobantes;
use App\Actions\Comprobantes\DescargarArchivo;
use App\Actions\Comprobantes\ResumirComprobantes;
use App\Http\Requests\Comprobantes\ListarComprobantesRequest;
use App\Http\Resources\ComprobanteResource;
use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use App\Support\Pagina;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class ComprobanteController
{
    public function index(ListarComprobantesRequest $request, BuscarComprobantes $buscar): JsonResponse
    {
        $pagina = $buscar($request->validated(), Pagina::de($request));
        $ruc = (string) ConfiguracionEmpresa::value('ruc');

        return response()->json([
            'comprobantes' => $pagina->getCollection()->map(fn (Comprobante $c) => new ComprobanteResource($c, $ruc)),
            ...Pagina::datos($pagina),
        ]);
    }

    public function resumen(ResumirComprobantes $resumir): JsonResponse
    {
        return response()->json($resumir());
    }

    public function xml(Comprobante $comprobante, DescargarArchivo $descargar): Response
    {
        return $this->adjunto($descargar($comprobante, 'xml'), 'application/xml', "{$this->nombre($comprobante)}.xml");
    }

    public function cdr(Comprobante $comprobante, DescargarArchivo $descargar): Response
    {
        return $this->adjunto($descargar($comprobante, 'cdr'), 'application/zip', "R-{$this->nombre($comprobante)}.zip");
    }

    private function nombre(Comprobante $comprobante): string
    {
        return $comprobante->nombreArchivo(ConfiguracionEmpresa::findOrFail(1)->ruc);
    }

    private function adjunto(string $contenido, string $tipo, string $nombre): Response
    {
        return response($contenido, 200, ['Content-Type' => $tipo, 'Content-Disposition' => "attachment; filename=\"{$nombre}\""]);
    }
}
