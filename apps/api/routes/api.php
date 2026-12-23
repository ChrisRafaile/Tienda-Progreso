<?php

use App\Http\Controllers\SesionController;
use App\Http\Controllers\UsuarioController;
use App\Http\Controllers\VivoController;
use Illuminate\Support\Facades\Route;

// Sin autenticación a propósito: un chequeo de vida no puede depender de la sesión.
Route::get('/vivo', VivoController::class)->middleware('throttle:60,1')->name('vivo');

Route::post('/sesion', [SesionController::class, 'iniciar'])->middleware('throttle:ingreso');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/sesion', [SesionController::class, 'ver']);
    Route::delete('/sesion', [SesionController::class, 'cerrar']);

    Route::middleware('rol:admin')->group(function () {
        Route::get('/usuarios', [UsuarioController::class, 'index']);
        Route::post('/usuarios', [UsuarioController::class, 'store']);
        Route::patch('/usuarios/{usuario}', [UsuarioController::class, 'update'])->whereNumber('usuario');
    });
});
