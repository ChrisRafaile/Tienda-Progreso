<?php

use App\Http\Middleware\ExigirClaveDeTarea;
use App\Http\Middleware\ExigirRol;
use App\Http\Middleware\Idempotencia;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Al contenedor solo se llega por el balanceador o el proxy que va delante. Sin esto,
        // $request->ip() es la IP del proxy y los límites por IP son globales.
        $middleware->trustProxies(at: '*');
        $middleware->alias(['rol' => ExigirRol::class, 'idempotente' => Idempotencia::class, 'tarea' => ExigirClaveDeTarea::class]);
        // Es una API: sin sesión se responde 401, no hay pantalla a la que redirigir.
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
