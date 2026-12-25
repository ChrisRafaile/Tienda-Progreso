<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Una línea vendida. La descripción y el precio son los de ese momento. */
class VentaDetalle extends Model
{
    public $timestamps = false;

    protected $table = 'venta_detalles';

    protected $fillable = [
        'venta_id', 'repuesto_id', 'descripcion', 'cantidad', 'precio_unitario', 'descuento', 'afectacion_igv', 'total',
        'costo_unitario',
    ];

    protected function casts(): array
    {
        return [
            'cantidad' => 'decimal:3', 'precio_unitario' => 'decimal:2', 'descuento' => 'decimal:2',
            'total' => 'decimal:2', 'costo_unitario' => 'decimal:4',
        ];
    }

    public function repuesto(): BelongsTo
    {
        return $this->belongsTo(Repuesto::class);
    }
}
