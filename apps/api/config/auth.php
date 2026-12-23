<?php

use App\Models\Usuario;

// Solo tokens: la API no tiene sesiones ni cookies.
return [
    'defaults' => ['guard' => 'sanctum'],
    'guards' => [
        'sanctum' => ['driver' => 'sanctum', 'provider' => 'usuarios'],
    ],
    'providers' => [
        'usuarios' => ['driver' => 'eloquent', 'model' => Usuario::class],
    ],
];
