<?php

namespace App\Http\Resources;

use App\Models\Comprobante;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una fila de la lista de comprobantes.
 *
 * @mixin Comprobante
 */
class ComprobanteResource extends JsonResource
{
    public function __construct(Comprobante $comprobante, private readonly string $ruc)
    {
        parent::__construct($comprobante);
    }

    public function toArray(Request $request): array
    {
        return [
            ...$this->only(['id', 'tipo', 'serie', 'numero', 'total', 'estado_sunat', 'venta_id']),
            'fecha' => $this->emitido_en->toIso8601String(),
            'cliente' => $this->cliente_nombre,
            'documento' => $this->cliente_documento,
            // Por qué lo observó o rechazó SUNAT, o por qué no salió el último intento.
            'codigo' => $this->cdr_codigo,
            'detalle' => $this->cdr_descripcion,
            'modifica' => $this->numero($this->referencia),
            'reemplaza' => $this->numero($this->reemplaza),
            'reemplazada_por' => $this->numero($this->reemplazo),
            'venta_anulada' => $this->venta->estado === 'anulada',
            'tiene_xml' => (bool) $this->tiene_xml,
            'tiene_cdr' => (bool) $this->tiene_cdr,
            'archivo' => $this->nombreArchivo($this->ruc),
        ];
    }

    private function numero(?Comprobante $otro): ?string
    {
        return $otro ? "{$otro->serie}-{$otro->numero}" : null;
    }
}
