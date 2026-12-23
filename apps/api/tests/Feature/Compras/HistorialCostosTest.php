<?php

namespace Tests\Feature\Compras;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\TestCase;

class HistorialCostosTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    private function historial(int $repuesto, string $rol = 'admin', int $pagina = 1): TestResponse
    {
        return $this->con($this->token($this->usuario($rol)))->getJson("/api/repuestos/{$repuesto}/costos?pagina={$pagina}");
    }

    private function comprado(array $lineas, array $datos = []): int
    {
        $compra = $this->borrador($lineas, $datos);
        $this->registrar($compra)->assertOk();

        return $compra;
    }

    public function test_muestra_lo_comprado_del_mas_reciente_al_mas_antiguo(): void
    {
        $repuesto = $this->crear()['id'];
        $antigua = $this->comprado([$this->linea($repuesto, 4, '12.50')], ['fecha_emision' => '2026-01-05']);
        $reciente = $this->comprado([$this->linea($repuesto, 2, '15')], ['numero' => '124', 'fecha_emision' => '2026-02-10']);

        $costos = $this->historial($repuesto)->assertOk()->assertJsonPath('total', 2)->json('costos');

        $this->assertSame([$reciente, $antigua], array_column($costos, 'compra_id'));
        $this->assertSame(
            ['2026-02-10', 'Proveedor 20000001016', '01', 'F001', '124', '2.000', '15.0000'],
            [
                $costos[0]['fecha_emision'], $costos[0]['proveedor'], $costos[0]['tipo_documento'], $costos[0]['serie'],
                $costos[0]['numero'], $costos[0]['cantidad'], $costos[0]['costo_soles'],
            ],
        );
    }

    public function test_el_costo_va_en_soles_y_sin_el_igv_que_da_credito(): void
    {
        $repuesto = $this->crear()['id'];
        $this->comprado([$this->linea($repuesto, 1, '8.40')], ['moneda' => 'USD', 'tipo_cambio' => '3.75', 'fecha_emision' => '2026-01-05']);
        $this->comprado([$this->linea($repuesto, 1, '11.80')], ['numero' => '124', 'precios_con_igv' => true, 'fecha_emision' => '2026-02-05']);
        // La boleta no da crédito: el costo es lo pagado.
        $this->comprado([$this->linea($repuesto, 1, '11.80')], ['tipo_documento' => '03', 'numero' => '125', 'precios_con_igv' => true, 'fecha_emision' => '2026-03-05']);

        $costos = $this->historial($repuesto)->json('costos');

        $this->assertSame(['11.8000', '10.0000', '31.5000'], array_column($costos, 'costo_soles'));
    }

    public function test_no_cuenta_borradores_compras_anuladas_ni_otros_repuestos(): void
    {
        $repuesto = $this->crear()['id'];
        $otro = $this->crear(['sku' => 'PRG-OTRO-001', 'codigos' => []])['id'];
        $this->borrador([$this->linea($repuesto, 1, 10)]);
        $this->anularCompra($this->comprado([$this->linea($repuesto, 1, 11)], ['numero' => '124']))->assertOk();
        $this->comprado([$this->linea($otro, 1, 12)], ['numero' => '125']);

        $this->historial($repuesto)->assertOk()->assertJsonPath('total', 0)->assertJsonPath('costos', []);
    }

    public function test_solo_lo_ve_quien_puede_ver_costos(): void
    {
        $repuesto = $this->crear()['id'];

        $this->historial($repuesto, 'almacenero')->assertOk();
        $this->historial($repuesto, 'contador')->assertOk();
        $this->historial($repuesto, 'vendedor')->assertForbidden();
        $this->historial(999999)->assertNotFound();
    }

    public function test_sin_sesion_no_responde(): void
    {
        $this->getJson('/api/repuestos/1/costos')->assertUnauthorized();
    }

    public function test_pagina_de_diez_en_diez(): void
    {
        $repuesto = $this->crear()['id'];
        for ($n = 1; $n <= 11; $n++) {
            $this->comprado([$this->linea($repuesto, 1, $n)], ['numero' => (string) $n]);
        }

        $this->historial($repuesto)->assertJsonPath('total', 11)->assertJsonPath('por_pagina', 10)->assertJsonCount(10, 'costos');
        $this->historial($repuesto, pagina: 2)->assertJsonPath('pagina', 2)->assertJsonCount(1, 'costos');
    }
}
