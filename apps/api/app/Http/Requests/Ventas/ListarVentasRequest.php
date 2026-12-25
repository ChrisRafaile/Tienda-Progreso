<?php

namespace App\Http\Requests\Ventas;

use App\Models\VentaPago;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListarVentasRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d', ...$this->filled('desde') ? ['after_or_equal:desde'] : []],
            'estado' => ['nullable', 'in:completada,anulada'],
            'medio' => ['nullable', Rule::in(VentaPago::MEDIOS)],
            'vendedor' => ['nullable', 'integer'],
            'caja' => ['nullable', 'integer'],
        ];
    }
}
