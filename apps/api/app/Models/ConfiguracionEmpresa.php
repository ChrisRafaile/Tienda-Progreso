<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Los datos del emisor: una sola fila, la 1. */
class ConfiguracionEmpresa extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $table = 'configuracion_empresa';

    protected $fillable = ['id', 'ruc', 'razon_social', 'nombre_comercial', 'direccion_fiscal', 'ubigeo'];

    protected $hidden = ['id', 'tasa_igv'];
}
