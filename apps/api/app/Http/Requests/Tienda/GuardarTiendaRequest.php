<?php

namespace App\Http\Requests\Tienda;

use App\Rules\Ruc;
use Illuminate\Foundation\Http\FormRequest;

class GuardarTiendaRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'ruc' => ['bail', 'required', new Ruc],
            'razon_social' => ['required', 'string', 'max:160'],
            'nombre_comercial' => ['required', 'string', 'max:120'],
            'direccion_fiscal' => ['required', 'string', 'max:200'],
            'ubigeo' => ['bail', 'required', 'string', 'regex:/^\d{6}$/'],
        ];
    }

    public function messages(): array
    {
        return ['ubigeo.regex' => 'El ubigeo tiene 6 dígitos.'];
    }
}
