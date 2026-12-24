<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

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

    /** Lo que avisa stock mínimo: sin un mínimo puesto no se avisa. Coincide con el índice `repuestos_criticos`. */
    public function scopeBajoMinimo(Builder $consulta): void
    {
        $consulta->where('activo', true)->where('stock_minimo', '>', 0)->whereColumn('stock_actual', '<=', 'stock_minimo');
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

    /**
     * Bloqueados siempre en el mismo orden, para que dos operaciones no se traben entre sí.
     *
     * @return Collection<int, self>
     */
    public static function bloquearVarios(iterable $ids): Collection
    {
        return static::whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
    }

    public function movimientos(): HasMany
    {
        return $this->hasMany(MovimientoStock::class);
    }

    /** Autos a los que les sirve. */
    public function vehiculos(): BelongsToMany
    {
        return $this->belongsToMany(Vehiculo::class, 'compatibilidades')->withPivot('nota');
    }

    /** Cada par se guarda una sola vez, con el id menor primero. */
    public static function parEquivalente(int $uno, int $otro): array
    {
        return ['repuesto_a_id' => min($uno, $otro), 'repuesto_b_id' => max($uno, $otro)];
    }

    /**
     * Solo enlaces directos. Primero los activos con stock; los de baja, al final.
     *
     * @return Collection<int, self>
     */
    public function equivalentes(): Collection
    {
        $enlazados = fn (string $desde, string $hacia) => DB::table('equivalencias')->select($hacia)->where($desde, $this->id);

        return static::with(['marca', 'categoria', 'codigos'])
            ->where(fn ($q) => $q->whereIn('id', $enlazados('repuesto_a_id', 'repuesto_b_id'))
                ->orWhereIn('id', $enlazados('repuesto_b_id', 'repuesto_a_id')))
            ->orderByDesc('activo')->orderByRaw('(stock_actual > 0) desc')->orderBy('nombre')->orderBy('id')
            ->get();
    }
}
