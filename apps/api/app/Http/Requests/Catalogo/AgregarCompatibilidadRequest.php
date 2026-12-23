<?php

namespace App\Http\Requests\Catalogo;

use Illuminate\Foundation\Http\FormRequest;

class AgregarCompatibilidadRequest extends FormRequest
{
    public function rules(): array
    {
        $anio = ['integer', 'between:1950,2100'];

        return [
            'marca' => ['required', 'string', 'max:60'],
            'modelo' => ['required', 'string', 'max:60'],
            'motor' => ['nullable', 'string', 'max:60'],
            'anio_desde' => ['required', ...$anio],
            'anio_hasta' => ['nullable', ...$anio, 'gte:anio_desde'],
            'nota' => ['nullable', 'string', 'max:200'],
        ];
    }
}
