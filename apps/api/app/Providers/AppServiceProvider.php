<?php

namespace App\Providers;

use App\Database\RepositorioDeMigraciones;
use Illuminate\Support\ServiceProvider;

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

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
