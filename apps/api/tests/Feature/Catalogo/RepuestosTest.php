<?php

namespace Tests\Feature\Catalogo;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RepuestosTest extends TestCase
{
    use ConRepuestos, RefreshDatabase;

    public function test_el_almacenero_crea_un_repuesto_completo_sin_precio(): void
    {
        $respuesta = $this->como('almacenero')->postJson('/api/repuestos', [
            'sku' => ' prg-flt-100 ',
            'nombre' => 'Filtro de aceite',
            'marca' => 'Marca Uno',
            'categoria' => 'Filtros',
            'ubicacion' => 'A-01',
            'stock_minimo' => '2',
            'codigos' => [['tipo' => 'oem', 'codigo' => '90915-YZZD2'], ['tipo' => 'barras', 'codigo' => '7750000000011']],
        ])->assertCreated();

        $respuesta->assertJsonPath('repuesto.sku', 'PRG-FLT-100')
            ->assertJsonPath('repuesto.precio_venta', '0.00')
            ->assertJsonPath('repuesto.stock_actual', '0.000')
            ->assertJsonPath('repuesto.stock_minimo', '2.000')
            ->assertJsonPath('repuesto.unidad_medida', 'NIU')
            ->assertJsonPath('repuesto.marca', 'Marca Uno')
            ->assertJsonPath('repuesto.categoria', 'Filtros')
            ->assertJsonPath('repuesto.activo', true)
            ->assertJsonCount(2, 'repuesto.codigos');
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'repuesto.creado')->count());
    }

    public function test_reutiliza_marca_y_categoria_sin_distinguir_mayusculas(): void
    {
        $this->crear(['marca' => 'Bosch', 'categoria' => 'Frenos']);

        $segundo = $this->crear(['marca' => '  BOSCH ', 'categoria' => 'frenos']);

        $this->assertSame(['Bosch', 'Frenos'], [$segundo['marca'], $segundo['categoria']]);
        $this->assertSame([1, 1], [DB::table('marcas')->count(), DB::table('categorias')->count()]);
    }

    public function test_solo_el_admin_pone_o_cambia_el_precio(): void
    {
        $repuesto = $this->crear(['precio_venta' => '45.50']);
        $ruta = "/api/repuestos/{$repuesto['id']}";
        $mensaje = 'Solo el administrador puede poner o cambiar el precio de venta.';

        $this->como('almacenero')->patchJson($ruta, ['precio_venta' => '40.00', 'ubicacion' => 'B-02'])
            ->assertStatus(422)->assertJsonPath('errors.precio_venta.0', $mensaje);
        $this->como('almacenero')->postJson('/api/repuestos', ['sku' => 'X-1', 'nombre' => 'X', 'marca' => 'Y', 'precio_venta' => '1'])
            ->assertStatus(422)->assertJsonPath('errors.precio_venta.0', $mensaje);
        $this->como('almacenero')->patchJson($ruta, ['ubicacion' => 'B-02'])
            ->assertOk()->assertJsonPath('repuesto.precio_venta', '45.50')->assertJsonPath('repuesto.ubicacion', 'B-02');
    }

    public function test_un_cambio_de_precio_queda_en_la_auditoria(): void
    {
        $repuesto = $this->crear(['precio_venta' => '45.50']);
        $admin = $this->usuario('admin');

        $this->con($this->token($admin))->patchJson("/api/repuestos/{$repuesto['id']}", ['precio_venta' => '49.90'])
            ->assertOk()->assertJsonPath('repuesto.precio_venta', '49.90');

        $fila = DB::table('auditoria')->where('accion', 'repuesto.precio')->sole();
        $this->assertSame([$admin->id, $repuesto['id']], [$fila->usuario_id, $fila->entidad_id]);
        $this->assertEquals(['antes' => '45.50', 'despues' => '49.90'], json_decode($fila->datos, true));
    }

    public static function quienVeElCosto(): array
    {
        return [['admin', true], ['almacenero', true], ['contador', true], ['vendedor', false]];
    }

    #[DataProvider('quienVeElCosto')]
    public function test_el_costo_solo_lo_ve_quien_debe(string $rol, bool $loVe): void
    {
        $id = $this->crear()['id'];
        DB::table('repuestos')->where('id', $id)->update(['costo_promedio' => 12.3456]);

        $ficha = $this->como($rol)->getJson("/api/repuestos/{$id}")->assertOk()->json('repuesto');
        $lista = $this->como($rol)->getJson('/api/repuestos')->assertOk()->json('repuestos.0');

        foreach ([$ficha, $lista] as $visto) {
            $this->assertSame($loVe, array_key_exists('costo_promedio', $visto));
        }
    }

    public static function soloLectura(): array
    {
        return [['vendedor'], ['contador']];
    }

    #[DataProvider('soloLectura')]
    public function test_vendedor_y_contador_solo_consultan(string $rol): void
    {
        $id = $this->crear()['id'];

        $this->como($rol)->getJson('/api/catalogo/opciones')->assertOk();
        $this->como($rol)->postJson('/api/repuestos', [])->assertForbidden();
        $this->como($rol)->patchJson("/api/repuestos/{$id}", ['activo' => false])->assertForbidden();
    }

    public function test_sin_sesion_no_hay_catalogo(): void
    {
        $this->getJson('/api/repuestos')->assertUnauthorized();
        $this->getJson('/api/catalogo/opciones')->assertUnauthorized();
    }

    public function test_valida_los_datos_en_espanol(): void
    {
        $this->crear(['sku' => 'PRG-1', 'codigos' => [['tipo' => 'barras', 'codigo' => '775-000']]]);

        $this->como('admin')->postJson('/api/repuestos', [
            'sku' => 'prg-1', 'nombre' => '', 'marca' => '', 'unidad_medida' => 'CAJA', 'precio_venta' => '-1',
            'stock_minimo' => '1.2345',
            'codigos' => [['tipo' => 'barras', 'codigo' => '775000'], ['tipo' => 'oem', 'codigo' => '---'], ['tipo' => 'x', 'codigo' => 'A1']],
        ])->assertStatus(422)->assertJsonValidationErrors([
            'sku', 'nombre', 'marca', 'unidad_medida', 'precio_venta', 'stock_minimo',
            'codigos.0.codigo', 'codigos.1.codigo', 'codigos.2.tipo',
        ])->assertJsonPath('errors.sku.0', 'Ese SKU ya existe.')
            ->assertJsonPath('errors.nombre.0', 'Falta el campo nombre.');
    }

    public function test_no_admite_el_mismo_codigo_dos_veces_ni_precios_con_tres_decimales(): void
    {
        $this->como('admin')->postJson('/api/repuestos', [
            'sku' => 'A-1', 'nombre' => 'A', 'marca' => 'M', 'precio_venta' => '1.234',
            'codigos' => [['tipo' => 'oem', 'codigo' => 'AB-12'], ['tipo' => 'oem', 'codigo' => 'ab12']],
        ])->assertStatus(422)->assertJsonValidationErrors(['precio_venta', 'codigos.1.codigo']);
    }

    public function test_el_stock_y_el_costo_no_se_tocan_desde_el_catalogo(): void
    {
        $repuesto = $this->crear(['stock_actual' => '50', 'costo_promedio' => '9']);

        $this->como('admin')->patchJson("/api/repuestos/{$repuesto['id']}", ['stock_actual' => '7', 'costo_promedio' => '3'])
            ->assertOk()->assertJsonPath('repuesto.stock_actual', '0.000')
            ->assertJsonPath('repuesto.costo_promedio', '0.0000');
    }

    public function test_los_codigos_se_reemplazan_solo_si_se_envian(): void
    {
        $repuesto = $this->crear(['codigos' => [['tipo' => 'oem', 'codigo' => 'UNO-1']]]);
        $ruta = "/api/repuestos/{$repuesto['id']}";

        $this->como('almacenero')->patchJson($ruta, ['nombre' => 'Otro'])->assertJsonPath('repuesto.codigos.0.codigo', 'UNO-1');
        $this->como('almacenero')->patchJson($ruta, ['codigos' => [['tipo' => 'parte', 'codigo' => 'DOS-2']]])
            ->assertOk()->assertJsonPath('repuesto.codigos', [['tipo' => 'parte', 'codigo' => 'DOS-2']]);
        $this->como('almacenero')->patchJson($ruta, ['codigos' => []])->assertJsonPath('repuesto.codigos', []);
    }

    public function test_conserva_su_propio_sku_y_codigo_de_barras_al_editar(): void
    {
        $codigos = [['tipo' => 'barras', 'codigo' => '7750000000028']];
        $repuesto = $this->crear(['sku' => 'PRG-9', 'codigos' => $codigos]);

        $this->como('almacenero')->patchJson("/api/repuestos/{$repuesto['id']}", ['sku' => 'prg-9', 'codigos' => $codigos])
            ->assertOk();
    }

    public function test_dar_de_baja_no_borra(): void
    {
        $id = $this->crear()['id'];

        $this->como('almacenero')->patchJson("/api/repuestos/{$id}", ['activo' => false])->assertOk();

        $this->como('vendedor')->getJson('/api/repuestos')->assertJsonPath('total', 0);
        $this->como('vendedor')->getJson('/api/repuestos?inactivos=1')->assertJsonPath('total', 1);
        $this->como('vendedor')->getJson("/api/repuestos/{$id}")->assertOk()->assertJsonPath('repuesto.activo', false);
    }

    public function test_un_id_que_no_existe_da_404(): void
    {
        $this->como('admin')->getJson('/api/repuestos/999999')->assertNotFound();
        $this->como('admin')->getJson('/api/repuestos/abc')->assertNotFound();
    }
}
