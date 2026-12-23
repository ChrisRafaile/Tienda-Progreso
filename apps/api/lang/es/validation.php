<?php

// Solo las reglas que se usan. Al añadir una regla nueva, traducirla aquí.
return [
    'boolean' => 'El campo :attribute debe ser sí o no.',
    'enum' => 'El valor de :attribute no es válido.',
    'max' => ['string' => 'El campo :attribute admite hasta :max caracteres.'],
    'min' => ['string' => 'El campo :attribute necesita al menos :min caracteres.'],
    'regex' => 'El campo :attribute tiene un formato no válido.',
    'required' => 'Falta el campo :attribute.',
    'string' => 'El campo :attribute debe ser texto.',
    'unique' => 'Ese :attribute ya existe.',

    'custom' => [
        'usuario' => [
            'regex' => 'El usuario lleva de 3 a 30 letras, números, puntos o guiones, sin espacios.',
        ],
    ],

    'attributes' => ['password' => 'contraseña'],
];
