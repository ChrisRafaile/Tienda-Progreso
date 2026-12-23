<?php

namespace App\Http\Requests\Acceso;

use App\Enums\Rol;
use App\Models\Usuario;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CrearUsuarioRequest extends FormRequest
{
    /** Las comparte el comando `usuario:crear`. */
    public static function reglas(): array
    {
        return [
            'nombre' => ['required', 'string', 'max:80'],
            'usuario' => ['required', 'string', 'regex:/^[a-z0-9._-]{3,30}$/', Rule::unique(Usuario::class, 'usuario')],
            // bcrypt ignora lo que pasa de 72 bytes.
            'password' => ['required', 'string', 'min:10', 'max:72'],
            'rol' => ['required', Rule::enum(Rol::class)],
        ];
    }

    public function rules(): array
    {
        return self::reglas();
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->usuario)) {
            $this->merge(['usuario' => Str::lower($this->usuario)]);
        }
    }
}
