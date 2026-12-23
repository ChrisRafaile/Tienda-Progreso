<?php

namespace App\Enums;

enum Rol: string
{
    case Admin = 'admin';
    case Almacenero = 'almacenero';
    case Vendedor = 'vendedor';
    case Contador = 'contador';
}
