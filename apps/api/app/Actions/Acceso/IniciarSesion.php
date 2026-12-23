<?php

namespace App\Actions\Acceso;

use App\Models\Auditoria;
use App\Models\Usuario;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class IniciarSesion
{
    /** @return array{token: string, usuario: Usuario} */
    public function __invoke(string $nombreDeUsuario, string $password, ?string $ip): array
    {
        $usuario = Usuario::whereRaw('lower(usuario) = ?', [$nombreDeUsuario])->first();

        if (! $this->claveCorrecta($usuario, $password) || ! $usuario->activo) {
            // Nunca se guarda lo tecleado: a veces es la contraseña en el campo equivocado.
            Auditoria::registrar('sesion.fallida', 'sesion', null, $usuario?->id, ['ip' => $ip]);

            throw ValidationException::withMessages(['usuario' => 'Usuario o contraseña incorrectos.']);
        }

        $usuario->tokens()->where('created_at', '<', now()->subMinutes(config('sanctum.expiration')))->delete();
        Auditoria::registrar('sesion.iniciada', 'sesion', null, $usuario->id, ['ip' => $ip]);

        return ['token' => $usuario->createToken('web')->plainTextToken, 'usuario' => $usuario];
    }

    private function claveCorrecta(?Usuario $usuario, string $password): bool
    {
        if ($usuario === null) {
            // Gasta lo mismo que una comprobación: el tiempo no delata qué usuarios existen.
            Hash::make($password);

            return false;
        }

        return Hash::check($password, $usuario->password);
    }
}
