<?php

namespace App\Http\Requests\Reportes;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** Días de Lima. Sin fechas, lo que va del mes hasta hoy. */
class PeriodoRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $hasta = $this->input('hasta') ?: CarbonImmutable::now('America/Lima')->toDateString();
        $desde = $this->input('desde') ?: (is_string($hasta) ? substr($hasta, 0, 8).'01' : null);

        $this->merge(['desde' => $desde, 'hasta' => $hasta]);
    }

    public function rules(): array
    {
        return [
            'desde' => ['bail', 'required', 'date_format:Y-m-d', 'before_or_equal:hasta'],
            'hasta' => ['required', 'date_format:Y-m-d'],
        ];
    }

    public function messages(): array
    {
        return [
            'desde.before_or_equal' => 'La fecha inicial no puede ser posterior a la final.',
            'desde.date_format' => 'La fecha inicial no es válida.',
            'hasta.date_format' => 'La fecha final no es válida.',
        ];
    }

    public function after(): array
    {
        return [function (Validator $validador) {
            if ($validador->errors()->isNotEmpty()) {
                return;
            }
            if (CarbonImmutable::parse($this->input('desde'))->addYear()->toDateString() <= $this->input('hasta')) {
                $validador->errors()->add('desde', 'El rango es de un año como máximo.');
            }
        }];
    }
}
