<?php

namespace App\Http\Requests\Catalogo;

use App\Models\Repuesto;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EnlazarEquivalenteRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'repuesto_id' => [
                'bail', 'required', 'integer',
                Rule::notIn([$this->route('repuesto')->id]),
                Rule::exists(Repuesto::class, 'id'),
            ],
        ];
    }
}
