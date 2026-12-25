<?php

namespace App\Support;

use Dompdf\Dompdf;
use Dompdf\Frame;
use Dompdf\Options;

/** Un PDF de 80 mm de ancho y tan largo como el ticket. */
class TicketPdf
{
    /** 80 mm en puntos. */
    private const ANCHO = 226.77;

    /** La primera pasada solo mide, en una hoja en la que todo cabe. */
    private const ALTO_DE_SOBRA = 14000.0;

    private const HOLGURA = 4;

    public function __invoke(string $html): string
    {
        $alto = 0.0;
        $this->componer($html, self::ALTO_DE_SOBRA, function (Frame $marco) use (&$alto) {
            if ($marco->get_node()->nodeName === 'body') {
                $alto = (float) $marco->get_margin_height();
            }
        });

        return (string) $this->componer($html, $alto + self::HOLGURA)->output();
    }

    private function componer(string $html, float $alto, ?callable $alMedir = null): Dompdf
    {
        // Sin recursos remotos: el ticket trae todo dentro.
        $pdf = new Dompdf(new Options(['isRemoteEnabled' => false, 'fontCache' => storage_path('framework/cache')]));
        if ($alMedir !== null) {
            $pdf->setCallbacks([['event' => 'end_frame', 'f' => $alMedir]]);
        }
        $pdf->setPaper([0, 0, self::ANCHO, $alto]);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->render();

        return $pdf;
    }
}
