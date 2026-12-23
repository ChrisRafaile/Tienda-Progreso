<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Proveedor extends Model
{
    protected $table = 'proveedores';

    protected $fillable = [
        'ruc', 'razon_social', 'nombre_comercial', 'direccion', 'contacto', 'telefono', 'correo',
        'dias_credito', 'dias_entrega', 'activo',
    ];

    protected $attributes = [
        'nombre_comercial' => null, 'direccion' => null, 'contacto' => null, 'telefono' => null,
        'correo' => null, 'dias_credito' => null, 'dias_entrega' => null, 'activo' => true,
    ];

    protected $hidden = ['created_at', 'updated_at'];

    protected function casts(): array
    {
        return ['dias_credito' => 'integer', 'dias_entrega' => 'integer', 'activo' => 'boolean'];
    }

    /** El nombre con que se le conoce en la tienda. */
    public function nombre(): string
    {
        return $this->nombre_comercial ?? $this->razon_social;
    }
}
