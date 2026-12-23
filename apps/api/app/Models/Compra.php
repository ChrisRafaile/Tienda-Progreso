<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Compra extends Model
{
    protected $table = 'compras';

    protected $attributes = ['estado' => 'borrador'];

    protected $fillable = [
        'proveedor_id', 'tipo_documento', 'serie', 'numero', 'fecha_emision', 'moneda', 'tipo_cambio',
        'precios_con_igv', 'subtotal', 'igv', 'total', 'estado', 'usuario_id', 'registrada_en',
    ];

    protected function casts(): array
    {
        return [
            'fecha_emision' => 'date',
            'tipo_cambio' => 'decimal:4',
            'precios_con_igv' => 'boolean',
            'subtotal' => 'decimal:2',
            'igv' => 'decimal:2',
            'total' => 'decimal:2',
            'registrada_en' => 'datetime',
        ];
    }

    public function proveedor(): BelongsTo
    {
        return $this->belongsTo(Proveedor::class);
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(CompraDetalle::class)->orderBy('id');
    }

    /** Como se lee en el papel: F001-123. */
    public function documento(): string
    {
        return "{$this->serie}-{$this->numero}";
    }

    /** Bloqueada dentro de la transacción: dos envíos no pueden moverla a la vez. */
    public static function bloquear(int $id, string $estado, string $mensaje): self
    {
        $compra = static::lockForUpdate()->findOrFail($id);
        abort_unless($compra->estado === $estado, 422, $mensaje);

        return $compra;
    }
}
