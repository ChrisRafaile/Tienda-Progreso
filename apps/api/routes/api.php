<?php

use App\Http\Controllers\AjusteController;
use App\Http\Controllers\CajaController;
use App\Http\Controllers\ClienteController;
use App\Http\Controllers\CompatibilidadController;
use App\Http\Controllers\CompraController;
use App\Http\Controllers\ComprobanteController;
use App\Http\Controllers\ConteoController;
use App\Http\Controllers\EquivalenciaController;
use App\Http\Controllers\HistorialCostosController;
use App\Http\Controllers\IngresoRapidoController;
use App\Http\Controllers\KardexController;
use App\Http\Controllers\MovimientoCajaController;
use App\Http\Controllers\NotaCreditoController;
use App\Http\Controllers\ProveedorController;
use App\Http\Controllers\ReporteMargenController;
use App\Http\Controllers\ReporteVentasController;
use App\Http\Controllers\RepuestoController;
use App\Http\Controllers\SerieController;
use App\Http\Controllers\SesionController;
use App\Http\Controllers\StockMinimoController;
use App\Http\Controllers\TareaEnvioController;
use App\Http\Controllers\TicketController;
use App\Http\Controllers\TiendaController;
use App\Http\Controllers\UsuarioController;
use App\Http\Controllers\VentaController;
use App\Http\Controllers\VivoController;
use Illuminate\Support\Facades\Route;

// Sin autenticación a propósito: un chequeo de vida no puede depender de la sesión.
Route::get('/vivo', VivoController::class)->middleware('throttle:60,1')->name('vivo');

Route::post('/sesion', [SesionController::class, 'iniciar'])->middleware('throttle:ingreso');

// La llama el Cron de Supabase, no una persona: clave compartida en vez de sesión.
Route::post('/tareas/enviar-comprobantes', TareaEnvioController::class)->middleware(['throttle:10,1', 'tarea']);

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

    // A cuánto se compró: todos menos el vendedor, que no ve costos.
    Route::get('/repuestos/{repuesto}/costos', HistorialCostosController::class)
        ->middleware('rol:admin,almacenero,contador')->whereNumber('repuesto');

    // Clientes de boletas y facturas: el contador solo los consulta.
    Route::get('/clientes', [ClienteController::class, 'index'])->middleware('rol:admin,vendedor,contador');
    Route::middleware('rol:admin,vendedor')->group(function () {
        Route::get('/clientes/{cliente}', [ClienteController::class, 'show'])->whereNumber('cliente');
        Route::post('/clientes', [ClienteController::class, 'store']);
        Route::put('/clientes/{cliente}', [ClienteController::class, 'update'])->whereNumber('cliente');
    });

    // La representación impresa: quién puede pedirla lo decide cada venta.
    Route::middleware('rol:admin,vendedor,contador')->group(function () {
        Route::get('/ventas/{venta}/ticket', [TicketController::class, 'html'])->whereNumber('venta');
        Route::get('/ventas/{venta}/ticket.pdf', [TicketController::class, 'pdf'])->whereNumber('venta');
    });

    // Cualquier comprobante, también las notas de crédito, para quien los ve y descarga.
    Route::middleware('rol:admin,contador')->group(function () {
        Route::get('/reportes/ventas', [ReporteVentasController::class, 'resumen']);
        Route::get('/reportes/ventas/por-dia', [ReporteVentasController::class, 'porDia']);
        Route::get('/reportes/ventas/csv', [ReporteVentasController::class, 'csv']);
        Route::get('/reportes/margen', [ReporteMargenController::class, 'resumen']);
        Route::get('/reportes/margen/productos', [ReporteMargenController::class, 'productos']);
        Route::get('/comprobantes', [ComprobanteController::class, 'index']);
        Route::get('/comprobantes/resumen', [ComprobanteController::class, 'resumen']);
        Route::get('/comprobantes/{comprobante}/xml', [ComprobanteController::class, 'xml'])->whereNumber('comprobante');
        Route::get('/comprobantes/{comprobante}/cdr', [ComprobanteController::class, 'cdr'])->whereNumber('comprobante');
        Route::get('/comprobantes/{comprobante}/ticket', [TicketController::class, 'comprobanteHtml'])->whereNumber('comprobante');
        Route::get('/comprobantes/{comprobante}/ticket.pdf', [TicketController::class, 'comprobantePdf'])->whereNumber('comprobante');
    });

    // Caja del mostrador. Todo lo que mueve dinero exige Idempotency-Key.
    Route::middleware('rol:admin,vendedor')->group(function () {
        Route::get('/cajas', [CajaController::class, 'index']);
        Route::get('/cajas/actual', [CajaController::class, 'actual']);
        Route::get('/cajas/{caja}', [CajaController::class, 'show'])->whereNumber('caja');
        Route::get('/cajas/{caja}/movimientos', [MovimientoCajaController::class, 'index'])->whereNumber('caja');
        Route::post('/cajas', [CajaController::class, 'store'])->middleware('idempotente');
        Route::post('/cajas/{caja}/movimientos', [MovimientoCajaController::class, 'store'])
            ->middleware('idempotente')->whereNumber('caja');
        Route::post('/cajas/{caja}/cierre', [CajaController::class, 'cerrar'])->middleware('idempotente')->whereNumber('caja');

        Route::get('/ventas', [VentaController::class, 'index']);
        Route::get('/ventas/vendedores', [VentaController::class, 'vendedores']);
        Route::get('/ventas/{venta}', [VentaController::class, 'show'])->whereNumber('venta');
        Route::post('/ventas', [VentaController::class, 'store'])->middleware('idempotente');
    });

    Route::middleware('rol:admin,almacenero')->group(function () {
        Route::get('/repuestos/{repuesto}/kardex', KardexController::class)->whereNumber('repuesto');
        Route::post('/repuestos/{repuesto}/compatibilidades', [CompatibilidadController::class, 'store'])->whereNumber('repuesto');
        Route::delete('/repuestos/{repuesto}/compatibilidades/{vehiculo}', [CompatibilidadController::class, 'destroy'])
            ->whereNumber(['repuesto', 'vehiculo']);
        Route::post('/repuestos/{repuesto}/equivalencias', [EquivalenciaController::class, 'store'])->whereNumber('repuesto');
        Route::delete('/repuestos/{repuesto}/equivalencias/{otro}', [EquivalenciaController::class, 'destroy'])
            ->whereNumber(['repuesto', 'otro']);
        Route::post('/repuestos', [RepuestoController::class, 'store']);
        Route::patch('/repuestos/{repuesto}', [RepuestoController::class, 'update'])->whereNumber('repuesto');

        // Conteo inicial: fija el stock de cada repuesto, una sola vez.
        Route::get('/stock-minimo', StockMinimoController::class);
        Route::get('/conteo', [ConteoController::class, 'index']);
        Route::get('/repuestos/{repuesto}/conteo', [ConteoController::class, 'show'])->whereNumber('repuesto');
        Route::post('/repuestos/{repuesto}/conteo', [ConteoController::class, 'store'])
            ->middleware('idempotente')->whereNumber('repuesto');

        // Compras: mercadería por regularizar, proveedores y facturas.
        Route::get('/ingresos-rapidos', [IngresoRapidoController::class, 'index']);
        Route::get('/proveedores', [ProveedorController::class, 'index']);
        Route::get('/proveedores/{proveedor}', [ProveedorController::class, 'show'])->whereNumber('proveedor');
        Route::post('/proveedores', [ProveedorController::class, 'store']);
        Route::patch('/proveedores/{proveedor}', [ProveedorController::class, 'update'])->whereNumber('proveedor');
        Route::get('/compras', [CompraController::class, 'index']);
        Route::get('/compras/{compra}', [CompraController::class, 'show'])->whereNumber('compra');
        Route::post('/compras', [CompraController::class, 'store'])->middleware('idempotente');
        Route::put('/compras/{compra}', [CompraController::class, 'update'])->whereNumber('compra');
        Route::delete('/compras/{compra}', [CompraController::class, 'destroy'])->whereNumber('compra');
        // Mueve stock y costos.
        Route::post('/compras/{compra}/registro', [CompraController::class, 'registrar'])
            ->middleware('idempotente')->whereNumber('compra');
    });

    Route::middleware('rol:admin')->group(function () {
        // Mueve stock: exige Idempotency-Key.
        Route::post('/repuestos/{repuesto}/ingresos-rapidos', [IngresoRapidoController::class, 'store'])
            ->middleware('idempotente')->whereNumber('repuesto');
        Route::post('/ingresos-rapidos/{ingreso}/anulacion', [IngresoRapidoController::class, 'anular'])
            ->middleware('idempotente')->whereNumber('ingreso');
        Route::post('/repuestos/{repuesto}/ajustes', AjusteController::class)
            ->middleware('idempotente')->whereNumber('repuesto');
        Route::post('/compras/{compra}/anulacion', [CompraController::class, 'anular'])
            ->middleware('idempotente')->whereNumber('compra');
        Route::post('/ventas/{venta}/notas-credito', [NotaCreditoController::class, 'store'])
            ->middleware('idempotente')->whereNumber('venta');
        Route::post('/comprobantes/{comprobante}/reemision', [NotaCreditoController::class, 'reemitir'])
            ->middleware('idempotente')->whereNumber('comprobante');
        Route::post('/ventas/{venta}/anulacion', [VentaController::class, 'anular'])
            ->middleware('idempotente')->whereNumber('venta');

        // Datos del emisor y sus series: deciden qué dice y cómo se numera cada comprobante.
        Route::get('/tienda', [TiendaController::class, 'show']);
        Route::put('/tienda', [TiendaController::class, 'update']);
        Route::get('/tienda/series', [SerieController::class, 'index']);
        Route::put('/tienda/series', [SerieController::class, 'update']);

        Route::get('/usuarios', [UsuarioController::class, 'index']);
        Route::post('/usuarios', [UsuarioController::class, 'store']);
        Route::patch('/usuarios/{usuario}', [UsuarioController::class, 'update'])->whereNumber('usuario');
    });
});
