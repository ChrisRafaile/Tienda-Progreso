<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Un cobro del mostrador. No se edita: a lo sumo se anula, mientras su caja siga abierta. */
class Venta extends Model
{
    public $timestamps = false;

    protected $table = 'ventas';

    protected $attributes = ['estado' => 'completada'];

    protected $fillable = [
        'sesion_caja_id', 'vendedor_id', 'op_gravada', 'op_exonerada', 'op_inafecta', 'igv', 'total', 'redondeo',
        'estado', 'anulada_en', 'anulada_motivo',
    ];

    protected function casts(): array
    {
        return [
            'op_gravada' => 'decimal:2', 'op_exonerada' => 'decimal:2', 'op_inafecta' => 'decimal:2',
            'igv' => 'decimal:2', 'total' => 'decimal:2', 'redondeo' => 'decimal:2',
            'created_at' => 'datetime', 'anulada_en' => 'datetime',
        ];
    }

    public function vendedor(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'vendedor_id');
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(VentaDetalle::class)->orderBy('id');
    }

    public function pagos(): HasMany
    {
        return $this->hasMany(VentaPago::class)->orderBy('id');
    }
}
