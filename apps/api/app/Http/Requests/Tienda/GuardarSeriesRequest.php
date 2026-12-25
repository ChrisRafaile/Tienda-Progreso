<?php

namespace App\Http\Requests\Tienda;

use App\Actions\Tienda\Casilleros;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

/** Un ambiente y los casilleros que se quieran cambiar. */
class GuardarSeriesRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        foreach (array_keys(Casilleros::TODOS) as $casillero) {
            $serie = $this->input("{$casillero}.serie");
            if (is_string($serie)) {
                $this->merge([$casillero => [...$this->input($casillero), 'serie' => Str::upper($serie)]]);
            }
        }
    }

    public function rules(): array
    {
        $reglas = ['ambiente' => ['required', 'in:beta,produccion']];

        foreach (Casilleros::TODOS as $casillero => [, $prefijo]) {
            $resto = 4 - strlen($prefijo);
            $reglas[$casillero] = ['sometimes', 'array'];
            $reglas["{$casillero}.serie"] = ["required_with:{$casillero}", 'string', "regex:/^{$prefijo}[A-Z0-9]{{$resto}}$/"];
            $reglas["{$casillero}.ultimo_numero"] = ["required_with:{$casillero}", 'integer', 'between:0,99999999'];
        }

        return $reglas;
    }

    public function messages(): array
    {
        return collect(Casilleros::TODOS)->mapWithKeys(fn (array $casillero, string $nombre) => [
            "{$nombre}.serie.regex" => "Son 4 letras o números y empieza con {$casillero[1]}.",
        ])->all();
    }
}
