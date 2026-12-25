<?php

namespace App\Http\Requests\Ventas;

use App\Models\Cliente;
use App\Models\VentaPago;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegistrarVentaRequest extends FormRequest
{
    private const DINERO = ['numeric', 'decimal:0,2', 'max:9999999'];

    public function rules(): array
    {
        return [
            'lineas' => ['required', 'array', 'min:1', 'max:100'],
            // Que exista se mira al bloquearlos, sin una consulta por línea.
            'lineas.*.repuesto_id' => ['required', 'integer', 'distinct'],
            'lineas.*.cantidad' => ['required', 'numeric', 'decimal:0,3', 'min:0.001', 'max:999999'],
            'lineas.*.precio_unitario' => ['required', ...self::DINERO, 'min:0'],
            'lineas.*.descuento' => ['nullable', ...self::DINERO, 'min:0'],
            'pagos' => ['required', 'array', 'min:1', 'max:5'],
            'pagos.*.medio' => ['required', 'distinct', Rule::in(VentaPago::MEDIOS)],
            'pagos.*.monto' => ['required', ...self::DINERO, 'min:0.01'],
            'pagos.*.referencia' => ['nullable', 'string', 'max:60'],
            // Sin decirlo, es boleta.
            'comprobante' => ['sometimes', 'in:boleta,factura'],
            'cliente_id' => ['nullable', 'integer', Rule::exists(Cliente::class, 'id')],
        ];
    }

    /** La moneda más chica es la de diez céntimos: no se recibe efectivo que no existe. */
    public function after(): array
    {
        return [function ($validador) {
            foreach ((array) $this->input('pagos') as $i => $pago) {
                $monto = (string) ($pago['monto'] ?? '');
                if (($pago['medio'] ?? null) === 'efectivo' && preg_match('/\.\d0*[1-9]/', $monto)) {
                    $validador->errors()->add("pagos.{$i}.monto", 'El efectivo va en múltiplos de S/ 0.10.');
                }
            }
        }];
    }
}
