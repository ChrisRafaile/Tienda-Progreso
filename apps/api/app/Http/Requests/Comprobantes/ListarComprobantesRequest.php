<?php

namespace App\Http\Requests\Comprobantes;

use Illuminate\Foundation\Http\FormRequest;

class ListarComprobantesRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d', ...$this->filled('desde') ? ['after_or_equal:desde'] : []],
            'tipo' => ['nullable', 'in:01,03,07'],
            'estado' => ['nullable', 'in:pendiente,enviado,aceptado,observado,rechazado'],
            'q' => ['nullable', 'string', 'max:80'],
        ];
    }
}
