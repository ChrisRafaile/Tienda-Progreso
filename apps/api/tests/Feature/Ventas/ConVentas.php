<?php

namespace Tests\Feature\Ventas;

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Caja\ConCaja;
use Tests\Feature\Compras\ConCompras;

trait ConVentas
{
    use ConCaja, ConCompras;

    /** Un repuesto con precio y unidades compradas a ese costo. */
    private function repuesto(string $precio = '10', string $stock = '20', string $costo = '6', array $datos = []): int
    {
        $id = $this->crear(['precio_venta' => $precio, ...$datos])['id'];
        if ($stock !== '0') {
            DB::table('movimientos_stock')->insert([
                'repuesto_id' => $id, 'tipo' => 'saldo_inicial', 'cantidad' => $stock, 'usuario_id' => $this->persona('admin')->id,
            ]);
        }
        DB::table('repuestos')->where('id', $id)->update(['costo_promedio' => $costo]);

        return $id;
    }

    private function item(int $repuesto, int|string $cantidad, string $precio, string $rebaja = '0'): array
    {
        return ['repuesto_id' => $repuesto, 'cantidad' => $cantidad, 'precio_unitario' => $precio, 'descuento' => $rebaja];
    }

    private function pago(string $medio, string $monto): array
    {
        return ['medio' => $medio, 'monto' => $monto];
    }

    private function vender(array $lineas, array $pagos, string $rol = 'vendedor', ?string $clave = null): TestResponse
    {
        return $this->envio('/api/ventas', ['lineas' => $lineas, 'pagos' => $pagos], $clave, $rol);
    }

    private function anular(int $venta, string $rol = 'admin', ?string $clave = null, string $motivo = 'Se cobró dos veces'): TestResponse
    {
        return $this->envio("/api/ventas/{$venta}/anulacion", ['motivo' => $motivo], $clave, $rol);
    }
}
