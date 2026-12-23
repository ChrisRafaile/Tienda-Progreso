<?php

namespace App\Http\Requests\Catalogo;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Los datos del auto se validan: ignorar uno mal escrito mostraría repuestos que no sirven.
 * El texto, la página y «inactivos» los tolera el controlador.
 */
class BuscarRepuestosRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'auto_marca' => ['nullable', 'string', 'max:60'],
            'auto_modelo' => ['nullable', 'string', 'max:60'],
            'auto_motor' => ['nullable', 'string', 'max:60'],
            'anio' => ['nullable', 'integer', 'between:1950,2100'],
        ];
    }
}
