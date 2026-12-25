<?php

namespace App\Http\Requests\Comprobantes;

use App\Models\Cliente;
use App\Rules\Ruc;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Alta y edición: se envía el cliente completo. */
class GuardarClienteRequest extends FormRequest
{
    // Tipos del catálogo 06 de SUNAT que identifican a alguien.
    private const DNI = '1';

    private const EXTRANJERIA = '4';

    private const RUC = '6';

    private const PASAPORTE = '7';

    protected function prepareForValidation(): void
    {
        $numero = $this->input('numero_documento');
        if (is_string($numero)) {
            $this->merge(['numero_documento' => Str::upper($numero)]);
        }
    }

    public function rules(): array
    {
        $tipo = $this->input('tipo_documento');
        $tipo = is_string($tipo) ? $tipo : '';
        $formato = match ($tipo) {
            self::DNI => ['regex:/^(?!0{8})\d{8}$/'],
            self::RUC => [new Ruc],
            self::EXTRANJERIA, self::PASAPORTE => ['regex:/^[A-Z0-9]{4,12}$/'],
            default => [],
        };
        $repetido = Rule::unique(Cliente::class, 'numero_documento')->where('tipo_documento', $tipo)->ignore($this->route('cliente'));

        return [
            'tipo_documento' => ['required', Rule::in([self::DNI, self::EXTRANJERIA, self::RUC, self::PASAPORTE])],
            'numero_documento' => ['bail', 'required', 'string', ...$formato, $repetido],
            'nombre' => ['required', 'string', 'max:160'],
            'direccion' => ['nullable', 'string', 'max:200'],
        ];
    }

    public function messages(): array
    {
        return [
            'numero_documento.regex' => $this->input('tipo_documento') === self::DNI
                ? 'El DNI tiene 8 dígitos.'
                : 'Entre 4 y 12 letras o números, sin guiones ni espacios.',
            'numero_documento.unique' => 'Ya hay un cliente con ese documento.',
        ];
    }
}
