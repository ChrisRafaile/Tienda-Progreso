<?php

namespace App\Http\Requests\Acceso;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

class IniciarSesionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'usuario' => ['required', 'string', 'max:60'],
            'password' => ['required', 'string', 'max:200'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->usuario)) {
            $this->merge(['usuario' => Str::lower(trim($this->usuario))]);
        }
    }
}
