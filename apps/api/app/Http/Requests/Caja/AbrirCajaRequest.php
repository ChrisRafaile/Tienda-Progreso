<?php

namespace App\Http\Requests\Caja;

use Illuminate\Foundation\Http\FormRequest;

class AbrirCajaRequest extends FormRequest
{
    public function rules(): array
    {
        return ['monto_inicial' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999']];
    }
}
