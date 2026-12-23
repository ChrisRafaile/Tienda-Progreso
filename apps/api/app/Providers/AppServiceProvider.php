<?php

namespace App\Providers;

use App\Database\RepositorioDeMigraciones;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->extend('migration.repository', fn ($_, $app) => new RepositorioDeMigraciones(
            $app['db'],
            $app['config']['database.migrations']['table'],
        ));
    }

    public function boot(): void
    {
        // Un usuario dado de baja deja de entrar aunque su token siga vigente.
        Sanctum::authenticateAccessTokensUsing(
            fn ($token, bool $valido) => $valido && $token->tokenable->activo,
        );

        RateLimiter::for('ingreso', $this->limitesDeIngreso(...));
    }

    /** @return list<Limit> */
    private function limitesDeIngreso(Request $request): array
    {
        $usuario = $request->input('usuario');
        $usuario = is_string($usuario) ? Str::lower(trim($usuario)) : '';
        $respuesta = fn () => response()->json(['message' => 'Demasiados intentos. Espera un minuto.'], 429);

        return [
            Limit::perMinute(5)->by("usuario:{$usuario}|{$request->ip()}")->response($respuesta),
            Limit::perMinute(30)->by("ip:{$request->ip()}")->response($respuesta),
        ];
    }
}
