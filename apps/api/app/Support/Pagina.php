<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;

/** `?page=` y `?per_page=` de todo listado. Lo ilegible vale por defecto y el tamaño tiene tope. */
final class Pagina
{
    private const TAMANO = 25;

    private const TOPE = 100;

    public function __construct(public readonly int $numero = 1, public readonly int $tamano = self::TAMANO) {}

    public static function de(Request $request, int $porDefecto = self::TAMANO): self
    {
        return new self(
            max(1, min($request->integer('page', 1), 100000)),
            max(1, min($request->integer('per_page') ?: $porDefecto, self::TOPE)),
        );
    }

    /** Lo que acompaña a las filas en la respuesta. */
    public static function datos(LengthAwarePaginator $pagina): array
    {
        return ['total' => $pagina->total(), 'pagina' => $pagina->currentPage(), 'por_pagina' => $pagina->perPage()];
    }
}
