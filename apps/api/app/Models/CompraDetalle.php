<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompraDetalle extends Model
{
    public $timestamps = false;

    protected $table = 'compra_detalles';

    /** `precio_unitario` es lo digitado; `costo_unitario`, lo mismo sin el IGV que da crédito. */
    protected $fillable = [
        'repuesto_id', 'cantidad', 'precio_unitario', 'costo_unitario', 'total', 'costo_promedio_previo',
    ];

    protected function casts(): array
    {
        return [
            'cantidad' => 'decimal:3',
            'precio_unitario' => 'decimal:4',
            'costo_unitario' => 'decimal:4',
            'total' => 'decimal:2',
            'costo_promedio_previo' => 'decimal:4',
        ];
    }

    public function repuesto(): BelongsTo
    {
        return $this->belongsTo(Repuesto::class);
    }
}
