<?php

namespace App\Http\Requests\Reportes;

/** El periodo, por qué marca o categoría mirar y cómo ordenar la lista. */
class MargenRequest extends PeriodoRequest
{
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'marca' => ['nullable', 'string', 'max:80'],
            'categoria' => ['nullable', 'string', 'max:80'],
            'agrupar' => ['nullable', 'in:repuesto,marca,categoria'],
            'orden' => ['nullable', 'in:unidades,importe'],
        ];
    }

    public function messages(): array
    {
        return [
            ...parent::messages(),
            'agrupar.in' => 'Se agrupa por repuesto, marca o categoría.',
            'orden.in' => 'Se ordena por unidades o por importe.',
        ];
    }
}
