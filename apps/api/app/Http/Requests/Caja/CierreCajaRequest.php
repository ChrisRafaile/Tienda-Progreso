<?php

namespace App\Http\Requests\Caja;

use Illuminate\Foundation\Http\FormRequest;

class CierreCajaRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'monto_contado' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999'],
            'observacion' => ['nullable', 'string', 'max:500'],
        ];
    }
}
