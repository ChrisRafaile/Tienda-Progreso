<?php

namespace App\Models;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Collection;

/** Boleta, factura o nota de crédito. Numerado y firmado, no se edita ni se borra. */
class Comprobante extends Model
{
    /** Cuánto tiempo puede quien cobró reimprimir su ticket con la caja todavía abierta. */
    private const MINUTOS_PARA_REIMPRIMIR = 15;

    public $timestamps = false;

    protected $table = 'comprobantes';

    protected $attributes = ['estado_sunat' => 'pendiente'];

    protected $fillable = [
        'venta_id', 'ambiente', 'tipo', 'serie', 'numero', 'emitido_en',
        'cliente_tipo_documento', 'cliente_documento', 'cliente_nombre', 'cliente_direccion',
        'op_gravada', 'op_exonerada', 'op_inafecta', 'igv', 'total', 'hash_firma', 'xml_firmado',
        'estado_sunat', 'cdr_codigo', 'cdr_descripcion', 'cdr_zip', 'xml_path', 'cdr_path',
        'intentos', 'enviado_en', 'respondido_en', 'proximo_intento_en', 'pdf_path',
        'referencia_id', 'motivo_nc', 'motivo_texto', 'devolucion_medio', 'devolucion_caja_id', 'reemplaza_id',
    ];

    protected $hidden = ['xml_firmado', 'cdr_zip'];

    protected function casts(): array
    {
        return [
            'numero' => 'integer', 'intentos' => 'integer', 'emitido_en' => 'datetime',
            'enviado_en' => 'datetime', 'respondido_en' => 'datetime', 'proximo_intento_en' => 'datetime',
        ];
    }

    /** Los de pruebas y los reales no se mezclan. */
    public function scopeDelAmbiente(Builder $consulta): void
    {
        $consulta->where('ambiente', config('negocio.sunat_ambiente'));
    }

    /** Del ambiente en uso y con el XML todavía en la base: falta enviarlo o archivarlo. */
    public function scopePorAtender(Builder $consulta): void
    {
        $consulta->delAmbiente()->whereNotNull('xml_firmado');
    }

    public function scopeListosParaEnviar(Builder $consulta): void
    {
        $consulta->porAtender()->where('estado_sunat', 'pendiente')->where(
            fn (Builder $toca) => $toca->whereNull('proximo_intento_en')->orWhere('proximo_intento_en', '<=', now()),
        )->where(
            // Una nota no sale antes de que SUNAT tenga lo que corrige.
            fn (Builder $lista) => $lista->where('tipo', '<>', '07')->orWhereHas(
                'referencia', fn (Builder $r) => $r->whereIn('estado_sunat', ['aceptado', 'observado', 'enviado']),
            ),
        );
    }

    public function scopeRespondidos(Builder $consulta): void
    {
        $consulta->porAtender()->whereIn('estado_sunat', ['aceptado', 'observado', 'rechazado']);
    }

    public function venta(): BelongsTo
    {
        return $this->belongsTo(Venta::class);
    }

    /** La boleta o factura que corrige una nota de crédito. */
    public function referencia(): BelongsTo
    {
        return $this->belongsTo(self::class, 'referencia_id');
    }

    public function notas(): HasMany
    {
        return $this->hasMany(self::class, 'referencia_id');
    }

    /** La nota rechazada en cuyo lugar se emitió esta: es la que movió el stock y el dinero. */
    public function reemplaza(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reemplaza_id');
    }

    /** La que se emitió en lugar de esta. */
    public function reemplazo(): HasOne
    {
        return $this->hasOne(self::class, 'reemplaza_id');
    }

    public function detallesNota(): HasMany
    {
        return $this->hasMany(NotaCreditoDetalle::class);
    }

    /** Lo que dice el comprobante: lo vendido, o en una nota lo que se devuelve. Nunca se guardan. */
    public function lineas(): Collection
    {
        if ($this->tipo !== '07') {
            return $this->venta->detalles()->with('repuesto:id,sku')->get();
        }

        if ($this->reemplaza_id !== null) {
            return $this->reemplaza->lineas();
        }

        return $this->detallesNota()->with('ventaDetalle.repuesto:id,sku')->orderBy('venta_detalle_id')->get()
            ->map(fn (NotaCreditoDetalle $d) => $d->ventaDetalle->replicate()
                ->fill(['cantidad' => $d->cantidad, 'total' => $d->total, 'descuento' => '0']));
    }

    /** Lo que hay que entregar por una nota. En efectivo, a favor del cliente: no hay céntimos sueltos. */
    public function aDevolver(): string
    {
        return match ($this->devolucion_medio) {
            null => '0.00',
            'efectivo' => (string) BigDecimal::of($this->total)->toScale(1, RoundingMode::Up)->toScale(2),
            default => $this->total,
        };
    }

    /** El ticket recién cobrado lo imprime quien vendió; después, quien puede ver la venta. */
    public function loPuedeImprimir(Usuario $autor): bool
    {
        $recienCobrado = $this->venta->vendedor_id === $autor->id
            && $this->emitido_en->gt(now()->subMinutes(self::MINUTOS_PARA_REIMPRIMIR));

        return $recienCobrado || Venta::whereKey($this->venta_id)->visiblesPara($autor)->exists();
    }

    /** Lo que lleva el QR impreso, en el orden de SUNAT (RS 113-2018, anexo A, 6.4). */
    public function textoQr(string $ruc): string
    {
        return implode('|', [
            $ruc, $this->tipo, $this->serie, $this->numero, $this->igv, $this->total,
            $this->emitido_en->timezone(config('negocio.zona_horaria'))->format('Y-m-d'),
            // Sin comprador identificado, lo mismo que declara el XML.
            $this->cliente_tipo_documento, $this->cliente_documento ?? '00000000', $this->hash_firma,
        ]);
    }

    /** El nombre que SUNAT exige para el XML y su ZIP. */
    public function nombreArchivo(string $ruc): string
    {
        return "{$ruc}-{$this->tipo}-{$this->serie}-{$this->numero}";
    }
}
