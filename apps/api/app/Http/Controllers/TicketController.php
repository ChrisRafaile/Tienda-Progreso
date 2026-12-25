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

/** El ticket de un comprobante, para imprimirlo o guardarlo en PDF. */
class TicketController
{
    public function __construct(private readonly ArmarTicket $armar) {}

    public function html(Request $request, Venta $venta): JsonResponse
    {
        return $this->enHtml($this->deLaVenta($request, $venta));
    }

    public function pdf(Request $request, Venta $venta, TicketPdf $pdf): Response
    {
        return $this->enPdf($this->deLaVenta($request, $venta), $pdf);
    }

    public function comprobanteHtml(Comprobante $comprobante): JsonResponse
    {
        return $this->enHtml($this->entregable($comprobante));
    }

    public function comprobantePdf(Comprobante $comprobante, TicketPdf $pdf): Response
    {
        return $this->enPdf($this->entregable($comprobante), $pdf);
    }

    private function enHtml(Comprobante $comprobante): JsonResponse
    {
        return response()->json(['html' => ($this->armar)($comprobante)]);
    }

    private function enPdf(Comprobante $comprobante, TicketPdf $pdf): Response
    {
        $nombre = $comprobante->nombreArchivo(ConfiguracionEmpresa::findOrFail(1)->ruc);

        return response($pdf(($this->armar)($comprobante)), 200, [
            'Content-Type' => 'application/pdf', 'Content-Disposition' => "inline; filename=\"{$nombre}.pdf\"",
        ]);
    }

    private function deLaVenta(Request $request, Venta $venta): Comprobante
    {
        $comprobante = $venta->comprobante;
        abort_if($comprobante === null, 404, 'Esta venta no tiene comprobante.');
        abort_unless(
            $comprobante->loPuedeImprimir($request->user()),
            403, 'Solo se reimprime lo que acabas de cobrar; lo demás, con la caja cerrada o el administrador.',
        );

        return $this->entregable($comprobante);
    }

    private function entregable(Comprobante $comprobante): Comprobante
    {
        abort_if($comprobante->estado_sunat === 'rechazado', 422, 'SUNAT rechazó este comprobante: no se imprime.');

        return $comprobante;
    }
}
