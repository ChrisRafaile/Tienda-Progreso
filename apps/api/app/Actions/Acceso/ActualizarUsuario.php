<?php

namespace App\Actions\Acceso;

use App\Enums\Rol;
use App\Models\Auditoria;
use App\Models\Usuario;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ActualizarUsuario
{
    /** @param array{nombre?: string, rol?: string, activo?: bool, password?: string} $cambios */
    public function __invoke(Usuario $usuario, array $cambios, Usuario $autor): Usuario
    {
        return DB::transaction(function () use ($usuario, $cambios, $autor) {
            $this->exigirOtroAdmin($usuario, $cambios);
            $usuario->update($cambios);
            $this->cerrarSesiones($usuario, $autor);

            Auditoria::registrar('usuario.actualizado', 'usuario', $usuario->id, $autor->id, [
                ...array_diff_key($cambios, ['password' => true]),
                ...isset($cambios['password']) ? ['clave' => 'cambiada'] : [],
            ]);

            return $usuario;
        });
    }

    /** El sistema nunca puede quedarse sin un administrador activo. */
    private function exigirOtroAdmin(Usuario $usuario, array $cambios): void
    {
        // Se bloquean todas las filas de admin: dos a la vez no pueden degradarse entre sí.
        $admins = Usuario::where('rol', Rol::Admin)->where('activo', true)->orderBy('id')->lockForUpdate()->pluck('id');

        if ($admins->all() !== [$usuario->id]) {
            return;
        }

        $mensaje = 'Es el único administrador activo. Crea otro antes de cambiarlo.';
        if (isset($cambios['rol']) && $cambios['rol'] !== Rol::Admin->value) {
            throw ValidationException::withMessages(['rol' => $mensaje]);
        }
        if (isset($cambios['activo']) && ! $cambios['activo']) {
            throw ValidationException::withMessages(['activo' => $mensaje]);
        }
    }

    /** Clave nueva o baja: se revocan sus tokens, salvo el que está usando quien lo pide. */
    private function cerrarSesiones(Usuario $usuario, Usuario $autor): void
    {
        if (! $usuario->wasChanged('password') && ! ($usuario->wasChanged('activo') && ! $usuario->activo)) {
            return;
        }

        $actual = $usuario->is($autor) ? $autor->currentAccessToken()->getKey() : null;
        $usuario->tokens()->when($actual, fn ($consulta) => $consulta->whereKeyNot($actual))->delete();
    }
}
