<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use BaconQrCode\Common\ErrorCorrectionLevel;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;

/** La representación impresa de un comprobante: el mismo HTML se imprime y se vuelve PDF. */
class ArmarTicket
{
    public function __invoke(Comprobante $comprobante): string
    {
        $tienda = ConfiguracionEmpresa::findOrFail(1);

        return view('ticket', [
            'comprobante' => $comprobante,
            'tienda' => $tienda,
            'lineas' => $comprobante->lineas(),
            'corrige' => $comprobante->referencia,
            'emitido' => $comprobante->emitido_en->timezone(config('negocio.zona_horaria'))->format('d/m/Y H:i'),
            'enLetras' => ArmarDocumento::enLetras($comprobante->total),
            'logo' => 'data:image/svg+xml;base64,'.base64_encode(file_get_contents(resource_path('marca/ticket.svg'))),
            'qr' => $this->qr($comprobante->textoQr($tienda->ruc)),
        ])->render();
    }

    /** SVG con corrección de errores Q, como pide SUNAT. */
    private function qr(string $texto): string
    {
        $dibujo = new Writer(new ImageRenderer(new RendererStyle(240), new SvgImageBackEnd));

        return 'data:image/svg+xml;base64,'.base64_encode($dibujo->writeString($texto, 'UTF-8', ErrorCorrectionLevel::Q()));
    }
}
