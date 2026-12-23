<?php

namespace App\Models;

use App\Enums\Rol;
use Illuminate\Foundation\Auth\User as Autenticable;
use Laravel\Sanctum\HasApiTokens;

class Usuario extends Autenticable
{
    use HasApiTokens;

    protected $table = 'usuarios';

    protected $fillable = ['nombre', 'usuario', 'password', 'rol', 'activo'];

    /** Lo único que sale en las respuestas. */
    protected $visible = ['id', 'nombre', 'usuario', 'rol', 'activo'];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'rol' => Rol::class, 'activo' => 'boolean'];
    }
}
