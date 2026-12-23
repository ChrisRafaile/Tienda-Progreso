<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Repuesto extends Model
{
    public const UNIDADES = ['NIU', 'SET', 'KT', 'PR', 'LTR', 'GLL', 'MTR'];

    protected $table = 'repuestos';

    /** Precio 0: todavía sin precio; lo pone el administrador. */
    protected $attributes = ['precio_venta' => 0];

    /** Sin stock ni costo: eso solo lo mueven el kardex y las compras. */
    protected $fillable = [
        'sku', 'nombre', 'descripcion', 'unidad_medida', 'ubicacion', 'precio_venta', 'stock_minimo', 'activo',
    ];

    protected function casts(): array
    {
        return [
            'precio_venta' => 'decimal:2',
            'costo_promedio' => 'decimal:4',
            'stock_actual' => 'decimal:3',
            'stock_minimo' => 'decimal:3',
            'activo' => 'boolean',
        ];
    }

    public function marca(): BelongsTo
    {
        return $this->belongsTo(Marca::class);
    }

    public function categoria(): BelongsTo
    {
        return $this->belongsTo(Categoria::class);
    }

    public function codigos(): HasMany
    {
        return $this->hasMany(RepuestoCodigo::class)->orderBy('id');
    }
}
