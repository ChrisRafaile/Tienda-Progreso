<?php

namespace App\Http\Requests\Compras;

use App\Models\Proveedor;
use App\Rules\Ruc;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Alta y edición. Al editar, cada campo es opcional. */
class GuardarProveedorRequest extends FormRequest
{
    public function rules(): array
    {
        $proveedor = $this->route('proveedor');
        $reglas = [
            'ruc' => ['bail', 'required', new Ruc, Rule::unique(Proveedor::class, 'ruc')->ignore($proveedor)],
            'razon_social' => ['required', 'string', 'max:160'],
        ];

        if ($proveedor) {
            $reglas = array_map(fn (array $regla) => ['sometimes', ...$regla], $reglas);
        }

        return [...$reglas, ...$this->opcionales()];
    }

    private function opcionales(): array
    {
        $dias = ['nullable', 'integer', 'between:0,365'];

        return [
            'nombre_comercial' => ['nullable', 'string', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:200'],
            'contacto' => ['nullable', 'string', 'max:100'],
            'telefono' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+()\- ]{6,}$/'],
            'correo' => ['nullable', 'email', 'max:120'],
            'dias_credito' => $dias,
            'dias_entrega' => $dias,
            'activo' => ['sometimes', 'boolean'],
        ];
    }
}
