<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Cliente extends Model
{
    protected $table = 'clientes';

    protected $fillable = ['tipo_documento', 'numero_documento', 'nombre', 'direccion'];

    protected $attributes = ['direccion' => null];

    protected $hidden = ['created_at', 'updated_at'];
}
