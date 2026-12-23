<?php

namespace Tests\Feature;

use Database\Seeders\DatosDeEjemploSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

class DatosDeEjemploTest extends TestCase
{
    use RefreshDatabase;

    public function test_carga_el_ejemplo_y_el_stock_entra_por_el_kardex(): void
    {
        $this->seed(DatosDeEjemploSeeder::class);

        $ejemplo = $this->ejemplo();
        $this->assertSame(count($ejemplo['suppliers']), DB::table('proveedores')->count());
        $this->assertSame(count($ejemplo['parts']), DB::table('repuestos')->count());

        foreach ($ejemplo['parts'] as $pieza) {
            $repuesto = DB::table('repuestos')->where('sku', $pieza['sku'])->first();
            $saldo = DB::table('movimientos_stock')
                ->where('repuesto_id', $repuesto->id)->where('tipo', 'saldo_inicial')->sum('cantidad');

            $this->assertEquals($pieza['stock'], $repuesto->stock_actual, $pieza['sku']);
            $this->assertEquals($pieza['stock'], $saldo, $pieza['sku']);
            $this->assertEquals($pieza['price_pen'], $repuesto->precio_venta, $pieza['sku']);
        }
    }

    public function test_guarda_codigos_y_compatibilidad_vehicular(): void
    {
        $this->seed(DatosDeEjemploSeeder::class);

        $pieza = $this->ejemplo()['parts'][0];
        $id = DB::table('repuestos')->where('sku', $pieza['sku'])->value('id');
        $oem = DB::table('repuesto_codigos')->where('repuesto_id', $id)->where('tipo', 'oem');
        $vehiculos = DB::table('compatibilidades')->where('repuesto_id', $id)->count();

        $this->assertSame($pieza['oem_code'], $oem->value('codigo'));
        $this->assertSame(count($pieza['compatible_vehicles']), $vehiculos);
        $this->assertSame(0, DB::table('usuarios')->where('activo', true)->count(), 'sin accesos de ejemplo');
    }

    public function test_repetirlo_no_duplica_nada(): void
    {
        $this->seed(DatosDeEjemploSeeder::class);
        $antes = $this->conteos();

        $this->seed(DatosDeEjemploSeeder::class);

        $this->assertSame($antes, $this->conteos());
    }

    public function test_se_niega_a_correr_en_produccion(): void
    {
        $this->app['env'] = 'production';
        $this->expectException(RuntimeException::class);

        app(DatosDeEjemploSeeder::class)->run();
    }

    private function ejemplo(): array
    {
        return json_decode(file_get_contents(DatosDeEjemploSeeder::archivo()), true, flags: JSON_THROW_ON_ERROR);
    }

    private function conteos(): array
    {
        $tablas = ['proveedores', 'repuestos', 'repuesto_codigos', 'vehiculos', 'compatibilidades', 'movimientos_stock'];

        return array_map(fn (string $tabla) => DB::table($tabla)->count(), $tablas);
    }
}
