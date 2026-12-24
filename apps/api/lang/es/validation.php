<?php

// Solo las reglas que se usan. Al añadir una regla nueva, traducirla aquí.
return [
    'array' => 'El campo :attribute debe ser una lista.',
    'between' => ['numeric' => 'El campo :attribute debe estar entre :min y :max.'],
    'boolean' => 'El campo :attribute debe ser sí o no.',
    'decimal' => 'El campo :attribute tiene demasiados decimales.',
    'email' => 'El campo :attribute no es un correo válido.',
    'enum' => 'El valor de :attribute no es válido.',
    'exists' => 'El valor de :attribute no existe.',
    'integer' => 'El campo :attribute debe ser un número entero.',
    'not_in' => 'El valor de :attribute no es válido.',
    'in' => 'El valor de :attribute no es válido.',
    'max' => [
        'array' => 'El campo :attribute admite hasta :max elementos.',
        'numeric' => 'El campo :attribute no puede pasar de :max.',
        'string' => 'El campo :attribute admite hasta :max caracteres.',
    ],
    'min' => [
        'numeric' => 'El campo :attribute no puede ser menor que :min.',
        'string' => 'El campo :attribute necesita al menos :min caracteres.',
    ],
    'numeric' => 'El campo :attribute debe ser un número.',
    'prohibited' => 'No puedes cambiar el campo :attribute.',
    'regex' => 'El campo :attribute tiene un formato no válido.',
    'required' => 'Falta el campo :attribute.',
    'string' => 'El campo :attribute debe ser texto.',
    'unique' => 'Ese :attribute ya existe.',

    'custom' => [
        'usuario' => [
            'regex' => 'El usuario lleva de 3 a 30 letras, números, puntos o guiones, sin espacios.',
        ],
        'anio_hasta' => [
            'gte' => 'El año final no puede ser menor que el inicial.',
        ],
        'repuesto_id' => [
            'not_in' => 'Un repuesto no puede ser equivalente de sí mismo.',
        ],
        'telefono' => [
            'regex' => 'El teléfono lleva números, espacios, +, guiones o paréntesis.',
        ],
        'sku' => [
            'regex' => 'El SKU lleva letras, números, puntos, guiones o barras, sin espacios.',
        ],
        'precio_venta' => [
            'prohibited' => 'Solo el administrador puede poner o cambiar el precio de venta.',
        ],
        'codigos.*.codigo' => [
            'regex' => 'El código necesita al menos una letra o un número.',
        ],
    ],

    'attributes' => [
        'anio' => 'año',
        'anio_desde' => 'año inicial',
        'anio_hasta' => 'año final',
        'auto_marca' => 'marca del auto',
        'codigos.*.codigo' => 'código',
        'codigos.*.tipo' => 'tipo de código',
        'fecha_emision' => 'fecha de emisión',
        'lineas' => 'repuestos',
        'lineas.*.cantidad' => 'cantidad',
        'lineas.*.precio_unitario' => 'precio',
        'numero' => 'número',
        'costo_unitario' => 'costo',
        'proveedor_id' => 'proveedor',
        'tipo_cambio' => 'tipo de cambio',
        'total_documento' => 'total del documento',
        'dias_credito' => 'días de crédito',
        'dias_entrega' => 'días de entrega',
        'direccion' => 'dirección',
        'password' => 'contraseña',
        'precio_venta' => 'precio de venta',
        'razon_social' => 'razón social',
        'ruc' => 'RUC',
        'telefono' => 'teléfono',
        'repuesto_id' => 'repuesto',
        'sku' => 'SKU',
        'stock_minimo' => 'stock mínimo',
        'unidad_medida' => 'unidad de medida',
    ],
];
