<?php

namespace Tests\Feature\Compras;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

trait ConCompras
{
    use ConIngresos;

    private ?int $proveedorId = null;

    private function proveedor(string $ruc = '20000001016', array $datos = []): int
    {
        return DB::table('proveedores')->insertGetId(['ruc' => $ruc, 'razon_social' => "Proveedor {$ruc}", ...$datos]);
    }

    /** Un repuesto que ya tiene unidades compradas a ese costo. */
    private function conStock(int $repuesto, string $cantidad, string $costo): void
    {
        DB::table('movimientos_stock')->insert([
            'repuesto_id' => $repuesto, 'tipo' => 'saldo_inicial', 'cantidad' => $cantidad, 'usuario_id' => $this->usuario('admin')->id,
        ]);
        DB::table('repuestos')->where('id', $repuesto)->update(['costo_promedio' => $costo]);
    }

    private function salida(int $repuesto, int $cantidad): void
    {
        DB::table('movimientos_stock')->insert([
            'repuesto_id' => $repuesto, 'tipo' => 'ajuste', 'cantidad' => -$cantidad,
            'motivo' => 'Salió del anaquel', 'usuario_id' => $this->usuario('admin')->id,
        ]);
    }

    private function promedio(int $repuesto): string
    {
        return DB::table('repuestos')->where('id', $repuesto)->value('costo_promedio');
    }

    private function linea(int $repuesto, int|string $cantidad, int|string $precio): array
    {
        return ['repuesto_id' => $repuesto, 'cantidad' => $cantidad, 'precio_unitario' => $precio];
    }

    private function documento(array $lineas, array $datos = []): array
    {
        return [
            'proveedor_id' => $this->proveedorId ??= $this->proveedor(),
            'tipo_documento' => '01', 'serie' => 'F001', 'numero' => '123', 'fecha_emision' => now()->subDay()->toDateString(),
            'moneda' => 'PEN', 'precios_con_igv' => false, 'lineas' => $lineas, ...$datos,
        ];
    }

    private function clave(): string
    {
        static $n = 0;

        return 'compra-'.str_pad((string) ++$n, 6, '0', STR_PAD_LEFT);
    }

    private function crearCompra(array $lineas, array $datos = []): TestResponse
    {
        return $this->admin($this->clave())->postJson('/api/compras', $this->documento($lineas, $datos));
    }

    private function borrador(array $lineas, array $datos = []): int
    {
        return $this->crearCompra($lineas, $datos)->assertCreated()->json('compra.id');
    }

    private function registrar(int $compra, array $datos = [], ?string $clave = null): TestResponse
    {
        return $this->admin($clave ?? $this->clave())->postJson("/api/compras/{$compra}/registro", $datos);
    }

    private function anularCompra(int $compra, array $datos = ['motivo' => 'Factura equivocada'], ?string $clave = null): TestResponse
    {
        return $this->admin($clave ?? $this->clave())->postJson("/api/compras/{$compra}/anulacion", $datos);
    }
}
