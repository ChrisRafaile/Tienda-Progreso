<?php

namespace Tests\Feature\Compras;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\TestCase;

class IngresoRapidoTest extends TestCase
{
    use ConRepuestos, RefreshDatabase;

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

    public function test_ingresa_al_instante_y_queda_en_el_kardex(): void
    {
        $id = $this->crear()['id'];

        $this->ingresar($id, ['cantidad' => '2.5', 'motivo' => '  Llegó sin guía  '])->assertCreated()
            ->assertJsonPath('ingreso.cantidad', '2.500')
            ->assertJsonPath('ingreso.motivo', 'Llegó sin guía')
            ->assertJsonPath('stock_actual', '2.500');

        $fila = DB::table('movimientos_stock')->sole();
        $this->assertSame(['ingreso_rapido', '2.500', '2.500', null], [$fila->tipo, $fila->cantidad, $fila->stock_resultante, $fila->costo_unitario]);
        $this->assertNotNull($fila->usuario_id);
    }

    public function test_sin_clave_de_envio_no_entra_nada(): void
    {
        $id = $this->crear()['id'];

        $this->ingresar($id, clave: null)->assertStatus(400)->assertJsonPath('message', 'Falta la clave de envío (Idempotency-Key).');
        $this->ingresar($id, clave: 'corta')->assertStatus(400);
        $this->ingresar($id, clave: str_repeat('a', 121))->assertStatus(400);

        $this->assertSame('0.000', $this->stock($id));
    }

    public function test_repetir_el_envio_no_duplica_y_devuelve_lo_mismo(): void
    {
        $id = $this->crear()['id'];

        $primera = $this->ingresar($id)->assertCreated()->assertHeaderMissing('Idempotency-Replayed');
        $segunda = $this->ingresar($id)->assertCreated()->assertHeader('Idempotency-Replayed', 'true');

        $this->assertEquals($primera->json(), $segunda->json());
        $this->assertSame(1, DB::table('movimientos_stock')->count());
        $this->assertSame('5.000', $this->stock($id));
    }

    public function test_la_misma_clave_con_otros_datos_se_rechaza(): void
    {
        $id = $this->crear()['id'];
        $this->ingresar($id)->assertCreated();

        $this->ingresar($id, [...self::DATOS, 'cantidad' => 50])->assertStatus(422)
            ->assertJsonPath('message', 'Ese envío ya se registró con otros datos. Revisa lo guardado antes de repetirlo.');

        $this->assertSame('5.000', $this->stock($id));
    }

    public function test_un_envio_rechazado_no_gasta_la_clave(): void
    {
        $id = $this->crear()['id'];

        $this->ingresar($id, [...self::DATOS, 'motivo' => 'ya'])->assertStatus(422)->assertJsonValidationErrors('motivo');
        $this->assertSame(0, DB::table('claves_idempotencia')->count());
        $this->ingresar($id)->assertCreated();
    }

    public function test_otra_clave_es_otro_ingreso_y_la_vencida_se_olvida(): void
    {
        $id = $this->crear()['id'];
        $this->ingresar($id)->assertCreated();
        $this->ingresar($id, clave: 'envio-0002')->assertCreated();
        $this->assertSame('10.000', $this->stock($id));

        DB::table('claves_idempotencia')->update(['expira_en' => now()->subMinute()]);
        $this->ingresar($id)->assertCreated()->assertHeaderMissing('Idempotency-Replayed');

        $this->assertSame('15.000', $this->stock($id));
        $this->assertSame(1, DB::table('claves_idempotencia')->count());
    }

    public function test_valida_cantidad_y_motivo_en_espanol(): void
    {
        $id = $this->crear()['id'];

        foreach ([0, -1, '1.2345', 100000, 'cinco'] as $cantidad) {
            $this->ingresar($id, [...self::DATOS, 'cantidad' => $cantidad])->assertStatus(422)->assertJsonValidationErrors('cantidad');
        }
        $this->ingresar($id, ['cantidad' => 1, 'motivo' => '     '])->assertStatus(422)
            ->assertJsonPath('errors.motivo.0', 'Falta el campo motivo.');
        $this->assertSame('0.000', $this->stock($id));
    }

    public function test_un_repuesto_de_baja_o_inexistente_no_recibe_stock(): void
    {
        $id = $this->crear(['activo' => false])['id'];

        $this->ingresar($id)->assertStatus(422)
            ->assertJsonPath('message', 'El repuesto está dado de baja: reactívalo antes de ingresar stock.');
        $this->ingresar(999999, clave: 'envio-0009')->assertNotFound();
        $this->assertSame(0, DB::table('movimientos_stock')->count());
    }

    public function test_lista_solo_lo_pendiente_del_mas_antiguo_al_mas_nuevo(): void
    {
        $uno = $this->crear(['nombre' => 'Filtro de prueba', 'sku' => 'PRG-LST-1'])['id'];
        $dos = $this->crear()['id'];
        $primero = $this->ingresar($uno)->json('ingreso.id');
        $this->ingresar($dos, clave: 'envio-0002')->assertCreated();
        $this->regularizar($primero, $uno);
        $this->ingresar($dos, ['cantidad' => 1, 'motivo' => 'Otra caja suelta'], 'envio-0003')->assertCreated();

        $lista = $this->como('almacenero')->getJson('/api/ingresos-rapidos')->assertOk()
            ->assertJsonPath('total', 2)->assertJsonPath('por_pagina', 25)->json('ingresos');

        $this->assertSame(['5.000', '1.000'], array_column($lista, 'cantidad'));
        $this->assertSame($dos, $lista[0]['repuesto']['id']);
        $this->assertSame(['id', 'sku', 'nombre', 'unidad_medida'], array_keys($lista[0]['repuesto']));
        $this->assertStringStartsWith('Persona', $lista[0]['usuario']);
        $this->assertMatchesRegularExpression('/^\d{4}-\d\d-\d\dT[\d:.]+Z$/', $lista[0]['fecha']);
    }

    public function test_solo_el_admin_ingresa_y_solo_quien_compra_ve_la_lista(): void
    {
        $id = $this->crear()['id'];
        $url = "/api/repuestos/{$id}/ingresos-rapidos";

        $this->con(null)->postJson($url, self::DATOS)->assertUnauthorized();
        foreach (['almacenero', 'vendedor', 'contador'] as $rol) {
            $this->como($rol)->withHeader('Idempotency-Key', "envio-{$rol}")->postJson($url, self::DATOS)->assertForbidden();
        }
        foreach (['vendedor', 'contador'] as $rol) {
            $this->como($rol)->getJson('/api/ingresos-rapidos')->assertForbidden();
        }
        $this->assertSame('0.000', $this->stock($id));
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
