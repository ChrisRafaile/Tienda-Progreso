<?php

namespace App\Http\Requests\Inventario;

use Illuminate\Foundation\Http\FormRequest;

class AjusteRequest extends FormRequest
{
    /** El tope también frena un código de barras leído por error en la cantidad. */
    public function rules(): array
    {
        return [
            'sentido' => ['required', 'in:entrada,salida'],
            'cantidad' => ['required', 'numeric', 'decimal:0,3', 'min:0.001', 'max:99999'],
            'motivo' => ['required', 'string', 'min:5', 'max:200'],
        ];
    }
}
