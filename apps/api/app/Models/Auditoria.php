<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Bitácora de solo inserción: la base impide editarla o borrarla. */
class Auditoria extends Model
{
    public $timestamps = false;

    protected $table = 'auditoria';

    protected $fillable = ['usuario_id', 'accion', 'entidad', 'entidad_id', 'datos'];

    protected function casts(): array
    {
        return ['datos' => 'array'];
    }

    public static function registrar(string $accion, string $entidad, ?int $entidadId, ?int $usuarioId, array $datos = []): void
    {
        self::create([
            'accion' => $accion,
            'entidad' => $entidad,
            'entidad_id' => $entidadId,
            'usuario_id' => $usuarioId,
            'datos' => (object) $datos,
        ]);
    }
}
