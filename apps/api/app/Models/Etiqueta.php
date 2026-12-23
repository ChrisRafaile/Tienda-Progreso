<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/** Marca o categoría: solo un nombre, único sin distinguir mayúsculas. */
abstract class Etiqueta extends Model
{
    public $timestamps = false;

    protected $fillable = ['nombre'];

    public static function llamada(string $nombre): static
    {
        return static::whereRaw('lower(nombre) = ?', [Str::lower($nombre)])->first()
            ?? static::create(['nombre' => $nombre]);
    }
}
