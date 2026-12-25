<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Boleta, factura o nota de crédito. Numerado y firmado, no se edita ni se borra. */
class Comprobante extends Model
{
    public $timestamps = false;

    protected $table = 'comprobantes';

    protected $attributes = ['estado_sunat' => 'pendiente'];

    protected $fillable = [
        'venta_id', 'ambiente', 'tipo', 'serie', 'numero', 'emitido_en',
        'cliente_tipo_documento', 'cliente_documento', 'cliente_nombre', 'cliente_direccion',
        'op_gravada', 'op_exonerada', 'op_inafecta', 'igv', 'total', 'hash_firma', 'xml_firmado',
        'estado_sunat', 'cdr_codigo', 'cdr_descripcion', 'cdr_zip', 'xml_path', 'cdr_path',
        'intentos', 'enviado_en', 'respondido_en', 'proximo_intento_en',
    ];

    protected $hidden = ['xml_firmado', 'cdr_zip'];

    protected function casts(): array
    {
        return [
            'numero' => 'integer', 'intentos' => 'integer', 'emitido_en' => 'datetime',
            'enviado_en' => 'datetime', 'respondido_en' => 'datetime', 'proximo_intento_en' => 'datetime',
        ];
    }

    /** Del ambiente en uso y con el XML todavía en la base: falta enviarlo o archivarlo. */
    public function scopePorAtender(Builder $consulta): void
    {
        $consulta->where('ambiente', config('negocio.sunat_ambiente'))->whereNotNull('xml_firmado');
    }

    public function scopeListosParaEnviar(Builder $consulta): void
    {
        $consulta->porAtender()->where('estado_sunat', 'pendiente')->where(
            fn (Builder $toca) => $toca->whereNull('proximo_intento_en')->orWhere('proximo_intento_en', '<=', now()),
        );
    }

    public function scopeRespondidos(Builder $consulta): void
    {
        $consulta->porAtender()->whereIn('estado_sunat', ['aceptado', 'observado', 'rechazado']);
    }

    /** El nombre que SUNAT exige para el XML y su ZIP. */
    public function nombreArchivo(string $ruc): string
    {
        return "{$ruc}-{$this->tipo}-{$this->serie}-{$this->numero}";
    }
}
