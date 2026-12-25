<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Lo cobrado por un medio. En efectivo, sin el vuelto. */
class VentaPago extends Model
{
    public const MEDIOS = ['efectivo', 'yape', 'plin', 'tarjeta', 'deposito'];

    public $timestamps = false;

    protected $table = 'venta_pagos';

    protected $fillable = ['venta_id', 'medio', 'monto', 'referencia'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2'];
    }
}
