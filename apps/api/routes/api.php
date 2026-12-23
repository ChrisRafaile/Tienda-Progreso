<?php

use App\Http\Controllers\CompatibilidadController;
use App\Http\Controllers\EquivalenciaController;
use App\Http\Controllers\IngresoRapidoController;
use App\Http\Controllers\ProveedorController;
use App\Http\Controllers\RepuestoController;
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

    // Catálogo: todos consultan; editan admin y almacenero.
    Route::get('/catalogo/opciones', [RepuestoController::class, 'opciones']);
    Route::get('/repuestos', [RepuestoController::class, 'index']);
    Route::get('/repuestos/{repuesto}', [RepuestoController::class, 'show'])->whereNumber('repuesto');

    Route::get('/vehiculos', [CompatibilidadController::class, 'vehiculos']);
    Route::get('/repuestos/{repuesto}/compatibilidades', [CompatibilidadController::class, 'index'])->whereNumber('repuesto');
    Route::get('/repuestos/{repuesto}/equivalencias', [EquivalenciaController::class, 'index'])->whereNumber('repuesto');

    Route::middleware('rol:admin,almacenero')->group(function () {
        Route::post('/repuestos/{repuesto}/compatibilidades', [CompatibilidadController::class, 'store'])->whereNumber('repuesto');
        Route::delete('/repuestos/{repuesto}/compatibilidades/{vehiculo}', [CompatibilidadController::class, 'destroy'])
            ->whereNumber(['repuesto', 'vehiculo']);
        Route::post('/repuestos/{repuesto}/equivalencias', [EquivalenciaController::class, 'store'])->whereNumber('repuesto');
        Route::delete('/repuestos/{repuesto}/equivalencias/{otro}', [EquivalenciaController::class, 'destroy'])
            ->whereNumber(['repuesto', 'otro']);
        Route::post('/repuestos', [RepuestoController::class, 'store']);
        Route::patch('/repuestos/{repuesto}', [RepuestoController::class, 'update'])->whereNumber('repuesto');

        // Compras: mercadería por regularizar y proveedores.
        Route::get('/ingresos-rapidos', [IngresoRapidoController::class, 'index']);
        Route::get('/proveedores', [ProveedorController::class, 'index']);
        Route::get('/proveedores/{proveedor}', [ProveedorController::class, 'show'])->whereNumber('proveedor');
        Route::post('/proveedores', [ProveedorController::class, 'store']);
        Route::patch('/proveedores/{proveedor}', [ProveedorController::class, 'update'])->whereNumber('proveedor');
    });

    Route::middleware('rol:admin')->group(function () {
        // Mueve stock: exige Idempotency-Key.
        Route::post('/repuestos/{repuesto}/ingresos-rapidos', [IngresoRapidoController::class, 'store'])
            ->middleware('idempotente')->whereNumber('repuesto');
        Route::post('/ingresos-rapidos/{ingreso}/anulacion', [IngresoRapidoController::class, 'anular'])
            ->middleware('idempotente')->whereNumber('ingreso');

        Route::get('/usuarios', [UsuarioController::class, 'index']);
        Route::post('/usuarios', [UsuarioController::class, 'store']);
        Route::patch('/usuarios/{usuario}', [UsuarioController::class, 'update'])->whereNumber('usuario');
    });
});
