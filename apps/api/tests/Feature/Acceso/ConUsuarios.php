<?php

namespace Tests\Feature\Acceso;

use App\Models\Usuario;
use Illuminate\Support\Facades\Auth;

trait ConUsuarios
{
    private const CLAVE = 'clave-de-prueba-123';

    private function usuario(string $rol = 'admin', array $datos = []): Usuario
    {
        static $n = 0;
        $n++;

        return Usuario::create([
            'nombre' => "Persona {$n}",
            'usuario' => "persona{$n}",
            'password' => self::CLAVE,
            'rol' => $rol,
            'activo' => true,
            ...$datos,
        ]);
    }

    /** Peticiones como las haría un navegador: con su token y sin sesión en memoria. */
    private function con(?string $token): static
    {
        Auth::forgetGuards();

        return $token === null ? $this->withoutToken() : $this->withToken($token);
    }

    private function token(Usuario $usuario): string
    {
        return $usuario->createToken('prueba')->plainTextToken;
    }
}
