<?php

namespace Tests\Feature\Compras;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\TestCase;

class CompraBorradorTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    public function test_guarda_un_borrador_con_sus_cuentas_sin_tocar_el_stock(): void
    {
        $repuesto = $this->crear(['nombre' => 'Filtro de prueba', 'sku' => 'PRG-CMP-1'])['id'];

        $compra = $this->crearCompra([$this->linea($repuesto, 10, '12.50')], ['serie' => ' f001 ', 'numero' => '000123'])
            ->assertCreated()->json('compra');

        $this->assertSame(['borrador', 'F001', '123', 'PEN', '1.0000', false], [
            $compra['estado'], $compra['serie'], $compra['numero'], $compra['moneda'], $compra['tipo_cambio'], $compra['precios_con_igv'],
        ]);
        $this->assertSame(['125.00', '22.50', '147.50'], [$compra['subtotal'], $compra['igv'], $compra['total']]);
        $linea = $compra['lineas'][0];
        $this->assertSame(['10.000', '12.5000', '12.5000', '125.00'], [
            $linea['cantidad'], $linea['precio_unitario'], $linea['costo_unitario'], $linea['total'],
        ]);
        $this->assertSame(['PRG-CMP-1', 'Filtro de prueba'], [$linea['repuesto']['sku'], $linea['repuesto']['nombre']]);
        $this->assertSame(0, DB::table('movimientos_stock')->count());
    }

    public function test_se_edita_y_se_borra_mientras_es_borrador(): void
    {
        $repuesto = $this->crear()['id'];
        $id = $this->borrador([$this->linea($repuesto, 10, 1)]);

        $this->admin(null)->putJson("/api/compras/{$id}", $this->documento([$this->linea($repuesto, 3, 10)], ['precios_con_igv' => true]))
            ->assertOk()->assertJsonPath('compra.total', '30.00')->assertJsonPath('compra.precios_con_igv', true)
            ->assertJsonCount(1, 'compra.lineas');
        $this->admin(null)->getJson("/api/compras/{$id}")->assertOk()->assertJsonPath('compra.lineas.0.precio_unitario', '10.0000');

        $this->admin(null)->deleteJson("/api/compras/{$id}")->assertNoContent();
        $this->admin(null)->getJson("/api/compras/{$id}")->assertNotFound();
        $this->assertSame(0, DB::table('compra_detalles')->count());
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'compra.borrada')->count());
    }

    public function test_una_linea_no_admite_datos_internos(): void
    {
        $linea = [...$this->linea($this->crear()['id'], 1, 10), 'costo_promedio_previo' => 999, 'costo_unitario' => 1];

        $this->crearCompra([$linea])->assertCreated()->assertJsonPath('compra.lineas.0.costo_unitario', '10.0000');

        $this->assertNull(DB::table('compra_detalles')->value('costo_promedio_previo'));
    }

    public function test_el_mismo_documento_del_proveedor_no_se_carga_dos_veces(): void
    {
        $repuesto = $this->crear()['id'];
        $lineas = [$this->linea($repuesto, 1, 1)];
        $id = $this->borrador($lineas);

        $this->crearCompra($lineas, ['serie' => 'f001', 'numero' => '00123'])->assertStatus(422)
            ->assertJsonPath('errors.numero.0', 'Ese documento del proveedor ya está cargado.');
        $this->crearCompra($lineas, ['proveedor_id' => $this->proveedor('20000002021')])->assertCreated();
        $this->admin(null)->putJson("/api/compras/{$id}", $this->documento($lineas))->assertOk();
    }

    public function test_valida_en_espanol(): void
    {
        $repuesto = $this->crear()['id'];
        $baja = $this->crear(['activo' => false])['id'];
        $inactivo = $this->proveedor('20000003035', ['activo' => false]);
        $errores = fn (array $lineas, array $datos = []) => $this->crearCompra($lineas, $datos)->assertStatus(422)->json('errors');
        $buena = [$this->linea($repuesto, 1, 1)];

        $this->assertArrayHasKey('lineas', $errores([]));
        $this->assertSame('Falta el tipo de cambio del día de emisión.', $errores($buena, ['moneda' => 'USD'])['tipo_cambio'][0]);
        $this->assertArrayHasKey('tipo_cambio', $errores($buena, ['moneda' => 'USD', 'tipo_cambio' => 37.5]));
        $this->assertArrayHasKey('fecha_emision', $errores($buena, ['fecha_emision' => now()->addDays(2)->toDateString()]));
        $this->assertArrayHasKey('proveedor_id', $errores($buena, ['proveedor_id' => $inactivo]));
        $this->assertSame('Ese repuesto no existe o está dado de baja.', $errores([$this->linea($baja, 1, 1)])['lineas.0.repuesto_id'][0]);
        $this->assertArrayHasKey('lineas.0.cantidad', $errores([$this->linea($repuesto, 0, 1)]));
        $this->assertArrayHasKey('lineas.0.precio_unitario', $errores([$this->linea($repuesto, 1, -1)]));
        $this->assertArrayHasKey('total_documento', $errores($buena, ['total_documento' => 99]));
        $this->assertSame(0, DB::table('compras')->count());
    }

    public function test_crear_exige_clave_y_repetirlo_no_duplica(): void
    {
        $datos = $this->documento([$this->linea($this->crear()['id'], 1, 1)]);

        $this->admin(null)->postJson('/api/compras', $datos)->assertStatus(400);
        $uno = $this->admin('crear-0001')->postJson('/api/compras', $datos)->assertCreated()->json();
        $dos = $this->admin('crear-0001')->postJson('/api/compras', $datos)->assertCreated()->json();

        $this->assertEquals($uno, $dos);
        $this->assertSame(1, DB::table('compras')->count());
    }

    public function test_lista_busca_y_filtra(): void
    {
        $lineas = [$this->linea($this->crear()['id'], 1, 1)];
        $vieja = $this->borrador($lineas, ['numero' => '1', 'fecha_emision' => now()->subDays(9)->toDateString()]);
        $nueva = $this->borrador($lineas, ['numero' => '2', 'proveedor_id' => $this->proveedor('20000002021', ['nombre_comercial' => 'Motores del Sur'])]);
        $this->registrar($nueva)->assertOk();
        $ids = fn (string $consulta) => array_column($this->admin(null)->getJson("/api/compras?{$consulta}")->assertOk()->json('compras'), 'id');

        $this->assertSame([$nueva, $vieja], $ids(''));
        $this->assertSame([$nueva], $ids('estado=registrada'));
        $this->assertSame([$nueva], $ids('q=motores'));
        $this->assertSame([$vieja], $ids('q=f001-1'));
        $this->assertSame([$vieja], $ids('q=F001-000001'));
        $this->admin(null)->getJson('/api/compras')->assertJsonPath('total', 2)->assertJsonPath('por_pagina', 25)
            ->assertJsonPath('compras.0.proveedor.nombre', 'Motores del Sur')->assertJsonMissingPath('compras.0.lineas');
    }

    public function test_solo_quien_compra_entra(): void
    {
        $id = $this->borrador([$this->linea($this->crear()['id'], 1, 1)]);

        $this->con(null)->getJson('/api/compras')->assertUnauthorized();
        foreach (['vendedor', 'contador'] as $rol) {
            $this->como($rol)->getJson('/api/compras')->assertForbidden();
            $this->como($rol)->getJson("/api/compras/{$id}")->assertForbidden();
            $this->como($rol)->deleteJson("/api/compras/{$id}")->assertForbidden();
        }
        $this->como('almacenero')->getJson("/api/compras/{$id}")->assertOk();
    }
}
