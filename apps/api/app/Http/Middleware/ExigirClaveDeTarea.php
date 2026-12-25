<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Para lo que llama un programa y no una persona: una clave compartida en `Authorization: Bearer`. */
class ExigirClaveDeTarea
{
    private const MINIMO = 32;

    public function handle(Request $request, Closure $next): Response
    {
        $clave = (string) config('negocio.tareas_clave');
        // Sin una clave larga configurada, la ruta no existe.
        abort_unless(strlen($clave) >= self::MINIMO, 404);
        abort_unless(hash_equals($clave, (string) $request->bearerToken()), 401, 'Clave de tarea incorrecta.');

        return $next($request);
    }
}
