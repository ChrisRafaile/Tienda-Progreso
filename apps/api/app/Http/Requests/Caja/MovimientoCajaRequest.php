<?php

namespace App\Http\Requests\Caja;

use Illuminate\Foundation\Http\FormRequest;

class MovimientoCajaRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'tipo' => ['required', 'in:ingreso,egreso'],
            'monto' => ['required', 'numeric', 'decimal:0,2', 'min:0.01', 'max:9999999'],
            'motivo' => ['required', 'string', 'min:5', 'max:200'],
        ];
    }
}
