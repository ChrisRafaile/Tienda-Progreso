<?php

namespace App\Enums;

enum Rol: string
{
    case Admin = 'admin';
    case Almacenero = 'almacenero';
    case Vendedor = 'vendedor';
    case Contador = 'contador';

    public function veCosto(): bool
    {
        return $this !== self::Vendedor;
    }

    public function fijaPrecio(): bool
    {
        return $this === self::Admin;
    }
}
