<?php

namespace App\Actions\Acceso;

use App\Models\Auditoria;
use App\Models\Usuario;
use Illuminate\Support\Facades\DB;

class CrearUsuario
{
    /** @param array{nombre: string, usuario: string, password: string, rol: string} $datos */
    public function __invoke(array $datos, ?int $autorId): Usuario
    {
        return DB::transaction(function () use ($datos, $autorId) {
            $usuario = Usuario::create([...$datos, 'activo' => true]);

            Auditoria::registrar('usuario.creado', 'usuario', $usuario->id, $autorId, [
                'usuario' => $usuario->usuario,
                'rol' => $usuario->rol->value,
            ]);

            return $usuario;
        });
    }
}
