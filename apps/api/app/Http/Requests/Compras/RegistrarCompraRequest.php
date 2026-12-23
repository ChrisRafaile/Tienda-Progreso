<?php

namespace App\Http\Requests\Compras;

use Illuminate\Foundation\Http\FormRequest;

/** Qué hacer con los ingresos rápidos pendientes de los repuestos de la compra. */
class RegistrarCompraRequest extends FormRequest
{
    public function rules(): array
    {
        $ids = ['sometimes', 'array', 'list', 'max:500'];

        return [
            'regularizar' => $ids,
            'regularizar.*' => ['integer', 'distinct'],
            'dejar_pendientes' => $ids,
            'dejar_pendientes.*' => ['integer', 'distinct'],
        ];
    }
}
