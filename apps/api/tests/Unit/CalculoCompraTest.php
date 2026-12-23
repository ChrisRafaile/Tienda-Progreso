<?php

namespace Tests\Unit;

use App\Actions\Compras\CalcularCompra;
use App\Actions\Compras\CostoPromedio;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class CalculoCompraTest extends TestCase
{
    private function calcular(string $tipo, bool $conIgv, array $lineas, ?string $impreso = null): array
    {
        $lineas = array_map(fn (array $l) => ['cantidad' => $l[0], 'precio_unitario' => $l[1]], $lineas);

        return (new CalcularCompra)($tipo, $conIgv, $lineas, $impreso);
    }

    private function totales(array $cuenta): array
    {
        return [$cuenta['subtotal'], $cuenta['igv'], $cuenta['total']];
    }

    public function test_factura_con_precios_sin_igv(): void
    {
        $cuenta = $this->calcular('01', false, [['10', '12.50'], ['2', '0.1']]);

        $this->assertSame(['125.20', '22.54', '147.74'], $this->totales($cuenta));
        $this->assertSame([['12.5000', '125.00'], ['0.1000', '0.20']], array_map(array_values(...), $cuenta['lineas']));
    }

    public function test_factura_con_precios_que_ya_incluyen_igv(): void
    {
        $cuenta = $this->calcular('01', true, [['3', '10']]);

        $this->assertSame(['25.42', '4.58', '30.00'], $this->totales($cuenta));
        $this->assertSame(['8.4746', '25.42'], array_values($cuenta['lineas'][0]));
    }

    public function test_boleta_u_otro_documento_el_costo_es_lo_pagado(): void
    {
        foreach (['03', '00'] as $tipo) {
            $cuenta = $this->calcular($tipo, false, [['3', '10']]);

            $this->assertSame(['30.00', '0.00', '30.00'], $this->totales($cuenta));
            $this->assertSame('10.0000', $cuenta['lineas'][0]['costo_unitario']);
        }
    }

    public function test_redondea_al_centimo_sin_coma_flotante(): void
    {
        $this->assertSame('1.01', $this->calcular('03', false, [['1', '1.005']])['total']);
        $this->assertSame('0.30', $this->calcular('03', false, [['3', '0.1']])['total']);
    }

    public function test_hasta_diez_centimos_manda_el_total_impreso(): void
    {
        $this->assertSame(['125.00', '22.60', '147.60'], $this->totales($this->calcular('01', false, [['10', '12.50']], '147.60')));
        $this->assertSame(['29.90', '0.00', '29.90'], $this->totales($this->calcular('03', false, [['3', '10']], '29.90')));
    }

    public function test_una_diferencia_mayor_no_pasa(): void
    {
        try {
            $this->calcular('01', false, [['10', '12.50']], '147.61');
            $this->fail('Aceptó un total que no cuadra.');
        } catch (ValidationException $error) {
            $this->assertSame(
                'Las líneas suman 147.50 y el documento dice 147.61. Revisa cantidades, precios e IGV.',
                $error->errors()['total_documento'][0],
            );
        }
    }

    public function test_promedio_ponderado_al_comprar_y_al_anular(): void
    {
        // 10 a 5.00 más 10 por 1000.00 en total.
        $this->assertSame('52.5000', CostoPromedio::alEntrar('10', '5', '10', '1000'));
        $this->assertSame('5.0000', CostoPromedio::alSalir('20', '52.5', '10', '1000'));
        $this->assertSame('3.3333', CostoPromedio::alEntrar('1', '3', '2', '7'));
    }

    public function test_sin_costo_conocido_manda_el_de_la_compra(): void
    {
        $this->assertSame('8.0000', CostoPromedio::alEntrar('10', '0', '5', '40'));
        $this->assertSame('8.0000', CostoPromedio::alEntrar('0', '3', '5', '40'));
    }

    public function test_si_la_cuenta_inversa_no_tiene_sentido_conserva_el_promedio(): void
    {
        $this->assertSame('52.5000', CostoPromedio::alSalir('15', '52.5', '10', '1000'));
        $this->assertSame('100.0000', CostoPromedio::alSalir('10', '100', '10', '1000'));
    }
}
