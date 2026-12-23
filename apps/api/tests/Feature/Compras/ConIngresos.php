<?php

namespace Tests\Feature\Compras;

use Illuminate\Support\Facades\DB;

trait ConIngresos
{
    private const DATOS = ['cantidad' => 5, 'motivo' => 'Llegó hoy, falta la factura'];

    /** Con la sesión ya abierta, para repetir un envío como la misma persona. */
    private function admin(?string $clave = 'envio-0001'): static
    {
        static $tokens = [];
        $this->con($tokens[$this->name()] ??= $this->token($this->usuario('admin')));

        return $clave === null ? $this->withoutHeader('Idempotency-Key') : $this->withHeader('Idempotency-Key', $clave);
    }

    private function ingresar(int $repuesto, array $datos = self::DATOS, ?string $clave = 'envio-0001')
    {
        return $this->admin($clave)->postJson("/api/repuestos/{$repuesto}/ingresos-rapidos", $datos);
    }

    private function stock(int $repuesto): string
    {
        return DB::table('repuestos')->where('id', $repuesto)->value('stock_actual');
    }

    /** Como quedará al registrar la factura: entra la compra y se descuenta el ingreso. */
    private function regularizar(int $ingreso, int $repuesto): void
    {
        $usuario = $this->usuario('admin')->id;
        $proveedor = DB::table('proveedores')->insertGetId(['ruc' => '20000001016', 'razon_social' => 'Andina']);
        $compra = DB::table('compras')->insertGetId([
            'proveedor_id' => $proveedor, 'tipo_documento' => '01', 'serie' => 'F001', 'numero' => '1',
            'fecha_emision' => '2026-01-05', 'usuario_id' => $usuario,
        ]);
        $detalle = DB::table('compra_detalles')->insertGetId([
            'compra_id' => $compra, 'repuesto_id' => $repuesto, 'cantidad' => 5, 'costo_unitario' => 1, 'total' => 5,
        ]);
        $fila = ['repuesto_id' => $repuesto, 'compra_detalle_id' => $detalle, 'usuario_id' => $usuario];
        DB::table('movimientos_stock')->insert([...$fila, 'tipo' => 'compra', 'cantidad' => 5]);
        DB::table('movimientos_stock')->insert([...$fila, 'tipo' => 'regularizacion', 'cantidad' => -5, 'regulariza_id' => $ingreso]);
    }
}
