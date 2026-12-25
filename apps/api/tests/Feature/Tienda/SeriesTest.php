<?php

namespace Tests\Feature\Tienda;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Ventas\ConVentas;
use Tests\TestCase;

class SeriesTest extends TestCase
{
    use ConVentas, RefreshDatabase;

    private const SERIES = [
        'factura' => ['serie' => 'F001', 'ultimo_numero' => 0],
        'boleta' => ['serie' => 'B001', 'ultimo_numero' => 25],
        'nc_factura' => ['serie' => 'FC01', 'ultimo_numero' => 0],
        'nc_boleta' => ['serie' => 'BC01', 'ultimo_numero' => 0],
    ];

    private const VACIA = ['serie' => null, 'ultimo_numero' => 0, 'usada' => false];

    private function ver(string $ambiente = 'beta'): array
    {
        return $this->como('admin')->getJson("/api/tienda/series?ambiente={$ambiente}")->assertOk()->json('series');
    }

    private function guardar(array $cambios = [], string $ambiente = 'beta')
    {
        return $this->como('admin')->putJson('/api/tienda/series', ['ambiente' => $ambiente, ...self::SERIES, ...$cambios]);
    }

    /** Una boleta emitida con esa serie, como la dejará la emisión. */
    private function emitir(string $serie, int $numero): void
    {
        $venta = DB::table('ventas')->insertGetId([
            'sesion_caja_id' => $this->abrir(), 'vendedor_id' => $this->persona('vendedor')->id, 'op_gravada' => 1, 'total' => 1,
        ]);
        DB::table('comprobantes')->insert([
            'venta_id' => $venta, 'ambiente' => 'beta', 'tipo' => '03', 'serie' => $serie, 'numero' => $numero,
            'cliente_tipo_documento' => '0', 'cliente_nombre' => 'Cliente varios',
            'op_gravada' => 1, 'op_exonerada' => 0, 'op_inafecta' => 0, 'igv' => 0, 'total' => 1,
        ]);
    }

    public function test_sin_registrar_muestra_los_cuatro_casilleros_vacios(): void
    {
        $this->assertSame(array_fill_keys(array_keys(self::SERIES), self::VACIA), $this->ver());
    }

    public function test_guarda_las_cuatro_series_de_cada_ambiente_por_separado(): void
    {
        $this->guardar()->assertOk()->assertJsonPath('series.boleta', ['serie' => 'B001', 'ultimo_numero' => 25, 'usada' => false]);

        $this->assertSame('FC01', $this->ver()['nc_factura']['serie']);
        $this->assertNull($this->ver('produccion')['boleta']['serie']);
        $this->assertSame(4, DB::table('series_comprobante')->count());
    }

    public function test_cambiar_una_serie_sin_usar_la_reemplaza(): void
    {
        $this->guardar()->assertOk();
        $this->guardar(['boleta' => ['serie' => ' b002 ', 'ultimo_numero' => 3]])->assertOk();

        $this->assertSame(['serie' => 'B002', 'ultimo_numero' => 3, 'usada' => false], $this->ver()['boleta']);
        $this->assertSame(4, DB::table('series_comprobante')->count());
    }

    public function test_una_serie_con_comprobantes_ya_no_se_cambia(): void
    {
        $this->guardar()->assertOk();
        $this->emitir('B001', 26);
        DB::table('series_comprobante')->where('serie', 'B001')->update(['ultimo_numero' => 26]);

        $this->assertSame(['serie' => 'B001', 'ultimo_numero' => 26, 'usada' => true], $this->ver()['boleta']);
        foreach ([['serie' => 'B002', 'ultimo_numero' => 0], ['serie' => 'B001', 'ultimo_numero' => 10]] as $cambio) {
            $this->guardar(['boleta' => $cambio])->assertStatus(422)->assertJsonValidationErrors('boleta.serie');
        }
        // Dejarla igual no estorba para cambiar las demás.
        $this->guardar(['boleta' => ['serie' => 'B001', 'ultimo_numero' => 26], 'factura' => ['serie' => 'F002', 'ultimo_numero' => 1]])->assertOk();
        $this->assertSame('F002', $this->ver()['factura']['serie']);
    }

    public function test_cada_serie_empieza_como_su_comprobante(): void
    {
        $malas = ['factura' => 'B001', 'boleta' => 'F001', 'nc_factura' => 'F001', 'nc_boleta' => 'FC01'];
        foreach ($malas as $casillero => $serie) {
            $this->guardar([$casillero => ['serie' => $serie, 'ultimo_numero' => 0]])
                ->assertStatus(422)->assertJsonValidationErrors("{$casillero}.serie");
        }
        foreach ([['serie' => 'B1', 'ultimo_numero' => 0], ['serie' => 'B001', 'ultimo_numero' => -1], ['serie' => 'B001', 'ultimo_numero' => 100000000]] as $mala) {
            $this->guardar(['boleta' => $mala])->assertStatus(422);
        }
        $this->guardar(ambiente: 'real')->assertStatus(422)->assertJsonValidationErrors('ambiente');
        $this->assertSame(0, DB::table('series_comprobante')->count());
    }

    public function test_solo_el_admin(): void
    {
        foreach (['almacenero', 'vendedor', 'contador'] as $rol) {
            $this->como($rol)->getJson('/api/tienda/series')->assertForbidden();
            $this->como($rol)->putJson('/api/tienda/series', ['ambiente' => 'beta', ...self::SERIES])->assertForbidden();
        }
    }
}
