<?php

namespace Tests\Feature\Compras;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\TestCase;

class AlertasCompraTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    private function linea1(int $compra): array
    {
        return $this->admin(null)->getJson("/api/compras/{$compra}")->assertOk()->json('compra.lineas.0');
    }

    private function conPrecio(string $precio, int|string $costo, array $datos = []): array
    {
        $repuesto = $this->crear(['precio_venta' => $precio])['id'];

        return $this->linea1($this->borrador([$this->linea($repuesto, 1, $costo)], $datos));
    }

    public function test_avisa_si_el_repuesto_no_tiene_precio_de_venta(): void
    {
        $linea = $this->conPrecio('0', 10);

        $this->assertSame(['sin_precio', '0.00', '10.0000'], [$linea['alerta'], $linea['precio_venta'], $linea['costo_soles']]);
    }

    public function test_avisa_si_sin_el_igv_de_la_venta_se_perderia(): void
    {
        // Se vende a 11.80 con IGV, o sea 10.00: un costo de 10.00 queda justo y 10.01 pierde.
        $this->assertNull($this->conPrecio('11.80', '10')['alerta']);
        $this->assertSame('margen_negativo', $this->conPrecio('11.80', '10.01', ['numero' => '124'])['alerta']);
    }

    public function test_en_dolares_compara_en_soles(): void
    {
        $linea = $this->conPrecio('40', 10, ['moneda' => 'USD', 'tipo_cambio' => '3.75']);

        $this->assertSame(['margen_negativo', '37.5000'], [$linea['alerta'], $linea['costo_soles']]);
    }

    public function test_nombra_los_campos_en_espanol(): void
    {
        $repuesto = $this->crear()['id'];

        $errores = $this->crearCompra([['repuesto_id' => $repuesto]], ['serie' => '', 'fecha_emision' => ''])
            ->assertStatus(422)->json('errors');

        $this->assertStringContainsString('cantidad', $errores['lineas.0.cantidad'][0]);
        $this->assertStringNotContainsString('lineas.0', $errores['lineas.0.cantidad'][0].$errores['lineas.0.precio_unitario'][0]);
        $this->assertStringContainsString('fecha de emisión', $errores['fecha_emision'][0]);
    }
}
