<?php

return [
    // Sin guardias de sesión: solo se acepta el token de la cabecera Authorization.
    'guard' => [],
    // Un día de tienda (16 h). Al día siguiente hay que volver a ingresar.
    'expiration' => 16 * 60,
    // Evita una escritura en la base por cada petición.
    'last_used_at' => false,
];
