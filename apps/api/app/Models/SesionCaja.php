<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Un turno de la caja del mostrador, de la apertura al arqueo. Solo una abierta a la vez. */
class SesionCaja extends Model
{
    public $timestamps = false;

    protected $table = 'sesiones_caja';

    protected $fillable = ['abierta_por', 'monto_inicial'];

    protected function casts(): array
    {
        return [
            'monto_inicial' => 'decimal:2', 'monto_esperado' => 'decimal:2', 'monto_contado' => 'decimal:2',
            'diferencia' => 'decimal:2', 'abierta_en' => 'datetime', 'cerrada_en' => 'datetime',
        ];
    }

    public function abridor(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'abierta_por');
    }

    public function cerrador(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'cerrada_por');
    }

    public function movimientos(): HasMany
    {
        return $this->hasMany(MovimientoCaja::class, 'sesion_caja_id');
    }

    public function abierta(): bool
    {
        return $this->cerrada_en === null;
    }
}
