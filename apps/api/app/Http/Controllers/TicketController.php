<?php

namespace App\Http\Controllers;

use App\Actions\Comprobantes\ArmarTicket;
use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use App\Models\Venta;
use App\Support\TicketPdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** El ticket de una venta, para imprimirlo en el mostrador o guardarlo en PDF. */
class TicketController
{
    public function __construct(private readonly ArmarTicket $armar) {}

    public function html(Request $request, Venta $venta): JsonResponse
    {
        return response()->json(['html' => ($this->armar)($this->comprobante($request, $venta))]);
    }

    public function pdf(Request $request, Venta $venta, TicketPdf $pdf): Response
    {
        $comprobante = $this->comprobante($request, $venta);
        $nombre = $comprobante->nombreArchivo(ConfiguracionEmpresa::findOrFail(1)->ruc);

        return response($pdf(($this->armar)($comprobante)), 200, [
            'Content-Type' => 'application/pdf', 'Content-Disposition' => "inline; filename=\"{$nombre}.pdf\"",
        ]);
    }

    private function comprobante(Request $request, Venta $venta): Comprobante
    {
        $comprobante = $venta->comprobante;
        abort_if($comprobante === null, 404, 'Esta venta no tiene comprobante.');
        abort_unless(
            $comprobante->loPuedeImprimir($request->user()),
            403, 'Solo se reimprime lo que acabas de cobrar; lo demás, con la caja cerrada o el administrador.',
        );
        abort_if($comprobante->estado_sunat === 'rechazado', 422, 'SUNAT rechazó este comprobante: no se imprime.');

        return $comprobante;
    }
}
