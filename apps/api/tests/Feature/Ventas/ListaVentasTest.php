<?php

namespace Tests\Feature\Ventas;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ListaVentasTest extends TestCase
{
    use ConVentas, RefreshDatabase;

    /** Tres ventas: efectivo (vendedor), yape (admin, anulada) y mixta de otro día. Devuelve sus ids. */
    private function sembrar(): array
    {
        $caja = $this->abrir();
        $repuesto = $this->repuesto('10');
        $linea = [$this->item($repuesto, 1, '10')];
        $efectivo = $this->vender($linea, [$this->pago('efectivo', '10')])->json('venta.id');
        $yape = $this->vender($linea, [$this->pago('yape', '10')], 'admin')->json('venta.id');
        $this->anular($yape)->assertOk();
        $mixta = $this->vender($linea, [$this->pago('plin', '5'), $this->pago('efectivo', '5')])->json('venta.id');
        // 23:30 del 9 de marzo en Lima.
        DB::table('ventas')->where('id', $mixta)->update(['created_at' => '2026-03-10 04:30:00+00']);

        return compact('caja', 'efectivo', 'yape', 'mixta');
    }

    private function ids(string $consulta = '', string $rol = 'vendedor'): array
    {
        return array_column($this->sesionDe($rol)->getJson("/api/ventas?{$consulta}")->assertOk()->json('ventas'), 'id');
    }

    public function test_lista_la_mas_reciente_primero_y_filtra(): void
    {
        ['caja' => $caja, 'efectivo' => $efectivo, 'yape' => $yape, 'mixta' => $mixta] = $this->sembrar();

        $this->assertSame([$yape, $efectivo, $mixta], $this->ids());
        $this->assertSame([$yape], $this->ids('estado=anulada'));
        $this->assertSame([$efectivo, $mixta], $this->ids('medio=efectivo'));
        $this->assertSame([$yape], $this->ids('vendedor='.$this->persona('admin')->id));
        $this->assertSame([$mixta], $this->ids('desde=2026-03-09&hasta=2026-03-09'));
        $this->assertSame([], $this->ids('caja='.($caja + 1)));
        $this->assertCount(3, $this->ids("caja={$caja}"));
    }

    public function test_cada_fila_dice_quien_cuanto_y_con_que(): void
    {
        ['mixta' => $mixta] = $this->sembrar();

        $fila = collect($this->sesionDe('vendedor')->getJson('/api/ventas')->json('ventas'))->firstWhere('id', $mixta);

        $this->assertSame('10.00', $fila['total']);
        $this->assertSame('completada', $fila['estado']);
        $this->assertSame($this->persona('vendedor')->nombre, $fila['vendedor']);
        $this->assertSame(['plin', 'efectivo'], $fila['medios']);
    }

    public function test_el_detalle_trae_lineas_y_pagos_sin_costos(): void
    {
        ['efectivo' => $efectivo] = $this->sembrar();

        $this->sesionDe('vendedor')->getJson("/api/ventas/{$efectivo}")->assertOk()
            ->assertJsonPath('venta.lineas.0.cantidad', '1.000')
            ->assertJsonPath('venta.pagos.0.medio', 'efectivo')
            ->assertJsonMissingPath('venta.lineas.0.costo_unitario');
        $this->sesionDe('vendedor')->getJson('/api/ventas/999999')->assertNotFound();
    }

    public function test_los_filtros_se_validan_y_el_almacen_no_entra(): void
    {
        $this->sesionDe('vendedor')->getJson('/api/ventas?medio=cheque&estado=otro&desde=ayer')
            ->assertUnprocessable()->assertJsonValidationErrors(['medio', 'estado', 'desde']);
        $this->sesionDe('almacenero')->getJson('/api/ventas')->assertForbidden();
        $this->sesionDe('contador')->getJson('/api/ventas')->assertForbidden();
    }
}
