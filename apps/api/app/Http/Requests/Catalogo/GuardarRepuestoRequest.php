<?php

namespace App\Http\Requests\Catalogo;

use App\Models\Repuesto;
use App\Models\RepuestoCodigo;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** Alta y edición. Al editar, cada campo es opcional. */
class GuardarRepuestoRequest extends FormRequest
{
    public function rules(): array
    {
        $repuesto = $this->route('repuesto');
        $reglas = [
            'sku' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9][A-Z0-9._\/-]*$/', Rule::unique(Repuesto::class, 'sku')->ignore($repuesto)],
            'nombre' => ['required', 'string', 'max:160'],
            'marca' => ['required', 'string', 'max:60'],
        ];

        if ($repuesto) {
            $reglas = array_map(fn (array $regla) => ['sometimes', ...$regla], $reglas);
        }

        return [...$reglas, ...$this->opcionales()];
    }

    private function opcionales(): array
    {
        return [
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'categoria' => ['nullable', 'string', 'max:60'],
            'ubicacion' => ['nullable', 'string', 'max:40'],
            'unidad_medida' => ['sometimes', 'required', Rule::in(Repuesto::UNIDADES)],
            'precio_venta' => [
                Rule::prohibitedIf(! $this->user()->rol->fijaPrecio()),
                'sometimes', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999',
            ],
            'stock_minimo' => ['sometimes', 'numeric', 'decimal:0,3', 'min:0', 'max:999999999'],
            'activo' => ['sometimes', 'boolean'],
            'codigos' => ['sometimes', 'array', 'max:20'],
            'codigos.*.tipo' => ['required', Rule::in(RepuestoCodigo::TIPOS)],
            'codigos.*.codigo' => ['required', 'string', 'max:60', 'regex:/[A-Za-z0-9]/'],
        ];
    }

    /** Sin repetidos, y un código de barras identifica a un solo repuesto. */
    public function after(): array
    {
        return [function (Validator $validador) {
            $vistos = [];

            foreach ((array) $this->input('codigos', []) as $i => $fila) {
                $tipo = $fila['tipo'] ?? null;
                $codigo = is_string($fila['codigo'] ?? null) ? RepuestoCodigo::normalizar($fila['codigo']) : '';
                if (! is_string($tipo) || $codigo === '') {
                    continue;
                }

                if (isset($vistos["{$tipo}:{$codigo}"])) {
                    $validador->errors()->add("codigos.{$i}.codigo", 'Ese código está repetido.');
                } elseif ($tipo === 'barras' && $this->barrasDeOtro($codigo)) {
                    $validador->errors()->add("codigos.{$i}.codigo", 'Ese código de barras ya es de otro repuesto.');
                }
                $vistos["{$tipo}:{$codigo}"] = true;
            }
        }];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->sku)) {
            $this->merge(['sku' => Str::upper(trim($this->sku))]);
        }
    }

    private function barrasDeOtro(string $codigo): bool
    {
        return RepuestoCodigo::where('tipo', 'barras')->where('codigo_normalizado', $codigo)
            ->when($this->route('repuesto'), fn ($q, Repuesto $propio) => $q->where('repuesto_id', '!=', $propio->id))
            ->exists();
    }
}
