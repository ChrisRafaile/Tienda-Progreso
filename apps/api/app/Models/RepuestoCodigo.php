<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RepuestoCodigo extends Model
{
    public const TIPOS = ['oem', 'parte', 'barras', 'alterno'];

    public $timestamps = false;

    protected $table = 'repuesto_codigos';

    protected $fillable = ['tipo', 'codigo'];

    /** Igual que la columna `codigo_normalizado`: solo letras y números, en mayúsculas. */
    public static function normalizar(string $codigo): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $codigo));
    }
}
