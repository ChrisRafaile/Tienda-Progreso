<?php

namespace App\Models;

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
    ];

    protected $hidden = ['xml_firmado'];

    protected function casts(): array
    {
        return ['numero' => 'integer', 'emitido_en' => 'datetime'];
    }
}
