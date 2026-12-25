<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Kardex: solo se inserta. El stock del repuesto lo actualiza la base. */
class MovimientoStock extends Model
{
    /** Los que admite la base. */
    public const TIPOS = [
        'saldo_inicial', 'compra', 'venta', 'ajuste', 'devolucion', 'anulacion_compra', 'anulacion_venta',
        'ingreso_rapido', 'regularizacion', 'anulacion_ingreso',
    ];

    public $timestamps = false;

    protected $table = 'movimientos_stock';

    protected $fillable = [
        'repuesto_id', 'tipo', 'cantidad', 'costo_unitario', 'motivo', 'compra_detalle_id', 'venta_detalle_id', 'regulariza_id',
        'comprobante_id',
        'usuario_id',
    ];

    protected function casts(): array
    {
        return ['cantidad' => 'decimal:3', 'stock_resultante' => 'decimal:3', 'created_at' => 'datetime'];
    }

    public function repuesto(): BelongsTo
    {
        return $this->belongsTo(Repuesto::class);
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class);
    }

    public function compraDetalle(): BelongsTo
    {
        return $this->belongsTo(CompraDetalle::class);
    }

    /** Ingresos rápidos sin anular y que ninguna factura ha descontado todavía. */
    public function scopePorRegularizar(Builder $consulta): void
    {
        $consulta->where('tipo', 'ingreso_rapido')->whereNotExists(fn ($q) => $q->selectRaw('1')
            ->from('movimientos_stock as r')->whereColumn('r.regulariza_id', 'movimientos_stock.id'));
    }
}
