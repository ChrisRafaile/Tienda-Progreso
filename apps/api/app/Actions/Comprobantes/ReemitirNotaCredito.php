<?php

namespace App\Actions\Comprobantes;

use App\Models\Auditoria;
use App\Models\Comprobante;
use App\Models\Venta;
use Illuminate\Support\Facades\DB;

/**
 * Vuelve a emitir una nota que SUNAT rechazó, con número y firma nuevos. La mercadería y el dinero ya
 * se movieron con la primera: esta es solo el documento y apunta a la que reemplaza.
 */
class ReemitirNotaCredito
{
    public function __construct(
        private readonly NumerarComprobante $numerar,
        private readonly FirmarComprobante $firmar,
        private readonly EnviarComprobante $enviar,
    ) {}

    public function __invoke(Comprobante $rechazada, int $autorId): Comprobante
    {
        return DB::transaction(function () use ($rechazada, $autorId) {
            // El mismo turno que al emitir: una nota a la vez por venta.
            Venta::lockForUpdate()->findOrFail($rechazada->venta_id);
            $rechazada->refresh();
            $this->comprobar($rechazada);

            $original = $rechazada->referencia;
            $nota = Comprobante::create([
                ...($this->numerar)($original->tipo === '01' ? 'nc_factura' : 'nc_boleta'),
                'reemplaza_id' => $rechazada->id, 'emitido_en' => now(),
                ...$rechazada->only([
                    'venta_id', 'referencia_id', 'motivo_nc', 'motivo_texto', 'op_gravada', 'op_exonerada', 'op_inafecta', 'igv', 'total',
                    'cliente_tipo_documento', 'cliente_documento', 'cliente_nombre', 'cliente_direccion',
                ]),
            ]);
            ($this->firmar)($nota);
            Auditoria::registrar('nota_credito.reemitida', 'comprobante', $nota->id, $autorId, [
                'venta' => $nota->venta_id, 'reemplaza' => $rechazada->id, 'rechazo' => $rechazada->cdr_codigo,
            ]);
            $this->enviar->alResponder($nota->id);

            return $nota;
        });
    }

    private function comprobar(Comprobante $nota): void
    {
        abort_unless(filled(config('negocio.sunat_certificado')), 422, 'La facturación no está configurada.');
        abort_unless($nota->tipo === '07' && $nota->estado_sunat === 'rechazado', 422, 'Solo se vuelve a emitir una nota de crédito que SUNAT rechazó.');
        abort_unless($nota->ambiente === config('negocio.sunat_ambiente'), 422, 'Esa nota es de otro ambiente de SUNAT.');
        abort_if($nota->reemplazo()->exists(), 422, 'Esa nota ya se volvió a emitir.');
    }
}
