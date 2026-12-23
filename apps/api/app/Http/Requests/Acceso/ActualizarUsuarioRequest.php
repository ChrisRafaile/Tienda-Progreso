<?php

namespace App\Http\Requests\Acceso;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;

class ActualizarUsuarioRequest extends FormRequest
{
    public function rules(): array
    {
        // El nombre de usuario no se cambia: es el que figura en el historial.
        $reglas = Arr::only(CrearUsuarioRequest::reglas(), ['nombre', 'rol', 'password']);
        $reglas['activo'] = ['boolean'];

        return array_map(fn (array $regla) => ['sometimes', ...$regla], $reglas);
    }
}
