<?php

namespace App\Http\Requests\Ventas;

use App\Models\VentaPago;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EmitirNotaCreditoRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'lineas' => ['required', 'array', 'min:1', 'max:100'],
            'lineas.*.venta_detalle_id' => ['required', 'integer', 'distinct'],
            'lineas.*.cantidad' => ['required', 'numeric', 'decimal:0,3', 'min:0.001', 'max:999999'],
            // Va escrito en la nota que recibe SUNAT.
            'motivo' => ['required', 'string', 'min:5', 'max:200'],
            // Sin él solo puede anularse: el cobro se deshace por donde entró.
            'devolucion_medio' => ['nullable', Rule::in(VentaPago::MEDIOS)],
        ];
    }
}
