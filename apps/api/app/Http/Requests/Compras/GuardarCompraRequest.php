<?php

namespace App\Http\Requests\Compras;

use App\Actions\Compras\GuardarCompra;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;

/** El documento completo, al crearlo y al corregir el borrador. */
class GuardarCompraRequest extends FormRequest
{
    /** «f001» y «000123» son el mismo papel que «F001» y «123». */
    protected function prepareForValidation(): void
    {
        $this->merge(array_filter([
            'serie' => is_string($serie = $this->input('serie')) ? Str::upper(trim($serie)) : null,
            'numero' => is_scalar($numero = $this->input('numero')) ? ltrim(trim((string) $numero), '0') : null,
        ], fn (?string $valor) => $valor !== null));
    }

    public function rules(): array
    {
        $hoy = now('America/Lima')->toDateString();

        return [
            'proveedor_id' => ['bail', 'required', 'integer', Rule::exists('proveedores', 'id')->where('activo', true)],
            'tipo_documento' => ['required', Rule::in(['01', '03', '00'])],
            'serie' => ['required', 'string', 'regex:/^[A-Z0-9-]{1,10}$/'],
            'numero' => ['bail', 'required', 'string', 'regex:/^[0-9]{1,12}$/', $this->sinRepetir()],
            'fecha_emision' => ['bail', 'required', 'date_format:Y-m-d', "before_or_equal:{$hoy}"],
            'moneda' => ['required', Rule::in(['PEN', 'USD'])],
            'tipo_cambio' => ['required_if:moneda,USD', 'nullable', 'numeric', 'decimal:0,4', 'between:1,20'],
            'precios_con_igv' => ['required', 'boolean'],
            'total_documento' => ['nullable', 'numeric', 'decimal:0,2', 'min:0'],
            ...$this->lineas(),
        ];
    }

    private function lineas(): array
    {
        return [
            'lineas' => ['required', 'array', 'list', 'min:1', 'max:200'],
            'lineas.*.repuesto_id' => ['bail', 'required', 'integer', Rule::exists('repuestos', 'id')->where('activo', true)],
            'lineas.*.cantidad' => ['required', 'numeric', 'decimal:0,3', 'min:0.001', 'max:99999'],
            'lineas.*.precio_unitario' => ['required', 'numeric', 'decimal:0,4', 'min:0', 'max:999999'],
        ];
    }

    /** El mismo documento del mismo proveedor, salvo que la carga anterior esté anulada. */
    private function sinRepetir(): Unique
    {
        $texto = fn (string $campo) => is_string($valor = $this->input($campo)) ? $valor : '';

        return Rule::unique('compras', 'numero')->ignore($this->route('compra'))->where(fn ($consulta) => $consulta
            ->where('proveedor_id', $this->integer('proveedor_id'))
            ->where('tipo_documento', $texto('tipo_documento'))
            ->whereRaw('upper(serie) = ?', [$texto('serie')])
            ->where('estado', '<>', 'anulada'));
    }

    public function messages(): array
    {
        return [
            'numero.unique' => GuardarCompra::DUPLICADA,
            'tipo_cambio.required_if' => 'Falta el tipo de cambio del día de emisión.',
            'lineas.*.repuesto_id.exists' => 'Ese repuesto no existe o está dado de baja.',
        ];
    }
}
