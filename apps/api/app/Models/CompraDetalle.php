<?php

namespace App\Models;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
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

    public function compra(): BelongsTo
    {
        return $this->belongsTo(Compra::class);
    }

    public function repuesto(): BelongsTo
    {
        return $this->belongsTo(Repuesto::class);
    }

    /** El costo sin IGV en soles, con el tipo de cambio de su documento. */
    public function costoSoles(string $tipoCambio): BigDecimal
    {
        return BigDecimal::of($this->costo_unitario)->multipliedBy($tipoCambio)->toScale(4, RoundingMode::HalfUp);
    }

    /** El precio de venta incluye IGV: el costo, con el mismo IGV, no debe pasarlo. */
    public function alerta(string $tipoCambio): ?string
    {
        $precio = BigDecimal::of($this->repuesto->precio_venta);

        return match (true) {
            $precio->isZero() => 'sin_precio',
            $this->costoSoles($tipoCambio)->multipliedBy('1.18')->isGreaterThan($precio) => 'margen_negativo',
            default => null,
        };
    }
}
