<?php

namespace App\Http\Requests\Inventario;

use App\Enums\Rol;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ConteoRequest extends FormRequest
{
    /** El tope también frena un código de barras leído por error en la cantidad. */
    public function rules(): array
    {
        return [
            'cantidad' => ['required', 'numeric', 'decimal:0,3', 'min:0', 'max:99999'],
            // En soles y sin IGV.
            'costo_unitario' => [
                'nullable', Rule::prohibitedIf(fn () => $this->user()->rol !== Rol::Admin),
                'numeric', 'decimal:0,4', 'gt:0', 'max:999999',
            ],
        ];
    }

    public function messages(): array
    {
        return ['costo_unitario.prohibited' => 'Solo el administrador anota el costo.'];
    }
}
