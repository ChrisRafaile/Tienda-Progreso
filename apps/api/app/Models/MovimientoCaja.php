<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Efectivo que entra o sale sin ser una venta. No se edita: se corrige con otro movimiento. */
class MovimientoCaja extends Model
{
    public $timestamps = false;

    protected $table = 'movimientos_caja';

    protected $fillable = ['sesion_caja_id', 'tipo', 'monto', 'motivo', 'usuario_id'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2', 'created_at' => 'datetime'];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class);
    }
}
