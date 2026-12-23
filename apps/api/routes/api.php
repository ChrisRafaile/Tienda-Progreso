<?php

use App\Http\Controllers\VivoController;
use Illuminate\Support\Facades\Route;

// Sin autenticación a propósito: un chequeo de vida no puede depender de la sesión.
Route::get('/vivo', VivoController::class)->middleware('throttle:60,1')->name('vivo');
