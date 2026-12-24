<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Que un repuesto ya se contó. Se inserta una vez y no se edita. */
class ConteoInicial extends Model
{
    public $timestamps = false;

    public $incrementing = false;

    protected $table = 'conteos_iniciales';

    protected $primaryKey = 'repuesto_id';

    protected $fillable = ['repuesto_id', 'cantidad', 'stock_previo', 'usuario_id'];

    protected function casts(): array
    {
        return ['cantidad' => 'decimal:3', 'stock_previo' => 'decimal:3', 'created_at' => 'datetime'];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class);
    }
}
