<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Uso en rutas: `rol:admin,contador`. Va siempre después de `auth:sanctum`. */
class ExigirRol
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        abort_unless(in_array($request->user()->rol->value, $roles, true), 403, 'No tienes permiso para esto.');

        return $next($request);
    }
}
