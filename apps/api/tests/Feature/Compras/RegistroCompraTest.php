<?php

namespace Tests\Feature\Compras;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\TestCase;

class RegistroCompraTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    public function test_registrar_suma_el_stock_y_promedia_el_costo_sin_igv(): void
    {
        $repuesto = $this->crear()['id'];
        $this->conStock($repuesto, '10', '5');
        $compra = $this->borrador([$this->linea($repuesto, 10, 118)], ['precios_con_igv' => true]);

        $this->registrar($compra)->assertOk()->assertJsonPath('compra.estado', 'registrada');

        $this->assertSame('20.000', $this->stock($repuesto));
        $this->assertSame('52.5000', $this->promedio($repuesto));
        $fila = DB::table('movimientos_stock')->where('tipo', 'compra')->sole();
        $this->assertSame(['10.000', '100.0000'], [$fila->cantidad, $fila->costo_unitario]);
        $this->assertNotNull(DB::table('compras')->value('registrada_en'));
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'compra.registrada')->count());
    }

    public function test_en_dolares_el_costo_se_pasa_a_soles(): void
    {
        $repuesto = $this->crear()['id'];
        $compra = $this->borrador([$this->linea($repuesto, 4, 10)], ['moneda' => 'USD', 'tipo_cambio' => '3.752']);

        $this->registrar($compra)->assertOk()->assertJsonPath('compra.total', '47.20');

        $this->assertSame('37.5200', $this->promedio($repuesto));
    }

    public function test_con_boleta_el_costo_es_lo_pagado(): void
    {
        $repuesto = $this->crear()['id'];

        $this->registrar($this->borrador([$this->linea($repuesto, 2, 118)], ['tipo_documento' => '03']))->assertOk();

        $this->assertSame('118.0000', $this->promedio($repuesto));
    }

    public function test_un_ingreso_rapido_cubierto_no_se_cuenta_dos_veces(): void
    {
        $repuesto = $this->crear()['id'];
        $this->conStock($repuesto, '10', '5');
        $ingreso = $this->ingresar($repuesto)->json('ingreso.id');
        $compra = $this->borrador([$this->linea($repuesto, 8, 10)]);
        $this->admin(null)->getJson("/api/compras/{$compra}")->assertJsonPath('ingresos_pendientes.0.id', $ingreso);

        $this->registrar($compra, ['regularizar' => [$ingreso]])->assertOk()->assertJsonPath('ingresos_pendientes', []);

        $this->assertSame('18.000', $this->stock($repuesto));
        // (10 × 5 + 8 × 10) / 18: las 5 provisionales no pesan.
        $this->assertSame('7.2222', $this->promedio($repuesto));
        $this->assertSame('-5.000', DB::table('movimientos_stock')->where('tipo', 'regularizacion')->value('cantidad'));
        $this->admin(null)->getJson('/api/ingresos-rapidos')->assertJsonPath('total', 0);
    }

    public function test_hay_que_decidir_cada_ingreso_pendiente(): void
    {
        $repuesto = $this->crear()['id'];
        $this->conStock($repuesto, '10', '5');
        $ingreso = $this->ingresar($repuesto)->json('ingreso.id');
        $compra = $this->borrador([$this->linea($repuesto, 10, 10)]);

        $this->registrar($compra)->assertStatus(422)->assertJsonPath(
            'errors.regularizar.0', 'Hay ingresos rápidos sin factura de estos repuestos: indica si esta compra los cubre.',
        );
        $this->assertSame('15.000', $this->stock($repuesto));
        $this->registrar($compra, ['dejar_pendientes' => [$ingreso]])->assertOk();

        $this->assertSame('25.000', $this->stock($repuesto));
        $this->assertSame('7.5000', $this->promedio($repuesto));
        $this->admin(null)->getJson('/api/ingresos-rapidos')->assertJsonPath('total', 1);
    }

    public function test_solo_cubre_ingresos_pendientes_de_sus_repuestos(): void
    {
        $repuesto = $this->crear()['id'];
        $otro = $this->crear()['id'];
        $ajeno = $this->ingresar($otro)->json('ingreso.id');
        $compra = $this->borrador([$this->linea($repuesto, 10, 10)]);

        foreach ([[$ajeno], [999999]] as $ids) {
            $this->registrar($compra, ['regularizar' => $ids])->assertStatus(422)->assertJsonValidationErrors('regularizar');
        }
        $this->assertSame(0, DB::table('movimientos_stock')->where('tipo', 'compra')->count());
    }

    public function test_si_el_stock_quedaria_negativo_no_se_registra_nada(): void
    {
        $uno = $this->crear()['id'];
        $dos = $this->crear(['nombre' => 'Correa de prueba'])['id'];
        $ingreso = $this->ingresar($dos, ['cantidad' => 10, 'motivo' => 'Caja sin guía'])->json('ingreso.id');
        $this->salida($dos, 9);
        $compra = $this->borrador([$this->linea($uno, 5, 1), $this->linea($dos, 2, 1)]);

        $this->registrar($compra, ['regularizar' => [$ingreso]])->assertStatus(422)->assertJsonPath(
            'message', 'No se puede registrar: Correa de prueba quedaría con stock negativo. Revisa la cantidad de la factura o del ingreso rápido.',
        );

        $this->assertSame(['0.000', '1.000'], [$this->stock($uno), $this->stock($dos)]);
        $this->assertSame('borrador', DB::table('compras')->value('estado'));
    }

    public function test_se_registra_una_sola_vez(): void
    {
        $repuesto = $this->crear()['id'];
        $compra = $this->borrador([$this->linea($repuesto, 3, 1)]);

        $this->admin(null)->postJson("/api/compras/{$compra}/registro")->assertStatus(400);
        $this->registrar($compra, clave: 'registro-01')->assertOk();
        $this->registrar($compra, clave: 'registro-01')->assertOk()->assertHeader('Idempotency-Replayed', 'true');
        $this->registrar($compra)->assertStatus(422)->assertJsonPath('message', 'Solo se puede registrar un borrador.');

        $this->assertSame('3.000', $this->stock($repuesto));
    }

    public function test_una_compra_registrada_no_se_edita_ni_se_borra(): void
    {
        $lineas = [$this->linea($this->crear()['id'], 1, 1)];
        $compra = $this->borrador($lineas);
        $this->registrar($compra)->assertOk();
        $mensaje = 'Una compra registrada no se edita: anúlala y vuelve a registrarla.';

        $this->admin(null)->putJson("/api/compras/{$compra}", $this->documento($lineas))->assertStatus(422)->assertJsonPath('message', $mensaje);
        $this->admin(null)->deleteJson("/api/compras/{$compra}")->assertStatus(422)->assertJsonPath('message', $mensaje);
    }

    public function test_dos_lineas_del_mismo_repuesto_se_promedian_juntas(): void
    {
        $repuesto = $this->crear()['id'];

        $this->registrar($this->borrador([$this->linea($repuesto, 1, 10), $this->linea($repuesto, 3, 20)]))->assertOk();

        $this->assertSame('4.000', $this->stock($repuesto));
        $this->assertSame('17.5000', $this->promedio($repuesto));
    }
}
