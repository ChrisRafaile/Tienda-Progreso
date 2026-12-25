<?php

namespace Tests\Feature\Caja;

use App\Models\Usuario;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Catalogo\ConRepuestos;

trait ConCaja
{
    use ConRepuestos;

    /** Una persona por rol en toda la prueba: la clave de envío es de cada usuario. */
    private array $personas = [];

    private function persona(string $rol): Usuario
    {
        return $this->personas[$rol] ??= $this->usuario($rol);
    }

    private function sesionDe(string $rol): static
    {
        return $this->con($this->token($this->persona($rol)));
    }

    private function envio(string $ruta, array $datos, ?string $clave = null, string $rol = 'vendedor'): TestResponse
    {
        static $n = 0;

        return $this->sesionDe($rol)->postJson($ruta, $datos, ['Idempotency-Key' => $clave ?? 'prueba-caja-'.++$n]);
    }

    private function abrir(string $inicial = '100', string $rol = 'vendedor'): int
    {
        return $this->envio('/api/cajas', ['monto_inicial' => $inicial], rol: $rol)->assertCreated()->json('caja.id');
    }

    private function mover(int $caja, string $tipo, string $monto, string $motivo = 'Movimiento de prueba'): TestResponse
    {
        return $this->envio("/api/cajas/{$caja}/movimientos", ['tipo' => $tipo, 'monto' => $monto, 'motivo' => $motivo]);
    }

    private function cerrar(int $caja, string $contado): TestResponse
    {
        return $this->envio("/api/cajas/{$caja}/cierre", ['monto_contado' => $contado]);
    }

    private function actual(string $rol = 'vendedor'): TestResponse
    {
        return $this->sesionDe($rol)->getJson('/api/cajas/actual')->assertOk();
    }

    /** Todavía no hay venta por la API: se escribe como la dejará. `$pagos` es medio => monto. */
    private function venta(int $caja, array $pagos, string $estado = 'completada'): void
    {
        $total = number_format(array_sum($pagos), 2, '.', '');
        $venta = DB::table('ventas')->insertGetId([
            'sesion_caja_id' => $caja, 'vendedor_id' => $this->persona('vendedor')->id, 'op_gravada' => $total,
            'total' => $total, 'estado' => $estado, 'anulada_en' => $estado === 'anulada' ? now() : null,
        ]);
        foreach ($pagos as $medio => $monto) {
            DB::table('venta_pagos')->insert(['venta_id' => $venta, 'medio' => $medio, 'monto' => $monto]);
        }
    }
}
