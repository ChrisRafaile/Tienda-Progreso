<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Cuánto de una línea vendida devuelve una nota de crédito. Solo se inserta. */
class NotaCreditoDetalle extends Model
{
    public $timestamps = false;

    public $incrementing = false;

    protected $table = 'nota_credito_detalles';

    protected $primaryKey = null;

    protected $fillable = ['comprobante_id', 'venta_detalle_id', 'cantidad', 'total'];

    protected function casts(): array
    {
        return ['cantidad' => 'decimal:3', 'total' => 'decimal:2'];
    }

    public function ventaDetalle(): BelongsTo
    {
        return $this->belongsTo(VentaDetalle::class);
    }
}
