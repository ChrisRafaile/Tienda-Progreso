<?php

namespace App\Http\Requests\Inventario;

use App\Models\MovimientoStock;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Un filtro mal escrito se rechaza: ignorarlo mostraría movimientos que no se pidieron. */
class KardexRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'tipo' => ['nullable', Rule::in(MovimientoStock::TIPOS)],
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d', Rule::when($this->filled('desde'), 'after_or_equal:desde')],
        ];
    }
}
