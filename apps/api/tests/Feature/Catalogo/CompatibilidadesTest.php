<?php

namespace Tests\Feature\Catalogo;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CompatibilidadesTest extends TestCase
{
    use ConRepuestos, RefreshDatabase;

    private const YARIS = ['marca' => 'Toyota', 'modelo' => 'Yaris', 'motor' => '1.3L / 1.5L', 'anio_desde' => 2014, 'anio_hasta' => 2023];

    private int $filtro;

    private int $bujia;

    protected function setUp(): void
    {
        parent::setUp();

        $this->filtro = $this->crear(['nombre' => 'Filtro', 'precio_venta' => '30'])['id'];
        $this->bujia = $this->crear(['nombre' => 'Bujía'])['id'];
    }

    private function agregar(int $repuesto, array $vehiculo = [], string $rol = 'almacenero')
    {
        return $this->como($rol)->postJson("/api/repuestos/{$repuesto}/compatibilidades", [...self::YARIS, ...$vehiculo]);
    }

    private function lista(int $repuesto): array
    {
        return $this->como('vendedor')->getJson("/api/repuestos/{$repuesto}/compatibilidades")->assertOk()->json('compatibilidades');
    }

    private function sirven(string $consulta): array
    {
        return array_column($this->como('vendedor')->getJson("/api/repuestos?{$consulta}")->assertOk()->json('repuestos'), 'nombre');
    }

    public function test_agrega_un_vehiculo_y_lo_muestra(): void
    {
        $this->agregar($this->filtro, ['nota' => 'Solo sedán'])->assertNoContent();

        $fila = $this->lista($this->filtro)[0];
        $this->assertIsInt($fila['vehiculo_id']);
        unset($fila['vehiculo_id']);
        $this->assertEquals([...self::YARIS, 'nota' => 'Solo sedán'], $fila);
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'repuesto.compatibilidad_agregada')->count());
    }

    public function test_motor_anio_final_y_nota_son_opcionales(): void
    {
        $this->como('admin')->postJson("/api/repuestos/{$this->filtro}/compatibilidades", ['marca' => 'Kia', 'modelo' => 'Rio', 'anio_desde' => 2018])
            ->assertNoContent();

        $fila = $this->lista($this->filtro)[0];
        $this->assertSame(['', null, null], [$fila['motor'], $fila['anio_hasta'], $fila['nota']]);
    }

    public function test_dos_repuestos_comparten_el_vehiculo_sin_duplicarlo(): void
    {
        $this->agregar($this->filtro)->assertNoContent();
        $this->agregar($this->bujia, ['marca' => 'TOYOTA', 'modelo' => 'yaris', 'motor' => '1.3l / 1.5l'])->assertNoContent();

        $this->assertSame(1, DB::table('vehiculos')->count());
        $this->assertSame(['Toyota', 'Yaris'], [$this->lista($this->bujia)[0]['marca'], $this->lista($this->bujia)[0]['modelo']]);
    }

    public function test_reutiliza_como_se_escribio_la_marca_y_el_modelo(): void
    {
        $this->agregar($this->filtro)->assertNoContent();
        $this->agregar($this->filtro, ['marca' => 'toyota', 'modelo' => 'YARIS', 'anio_desde' => 2007, 'anio_hasta' => 2013])->assertNoContent();

        $this->assertSame(['Toyota'], DB::table('vehiculos')->distinct()->pluck('marca')->all());
        $this->assertSame(['Yaris'], DB::table('vehiculos')->distinct()->pluck('modelo')->all());
    }

    public function test_no_repite_un_vehiculo_en_el_mismo_repuesto(): void
    {
        $this->agregar($this->filtro)->assertNoContent();

        $this->agregar($this->filtro, ['marca' => 'toyota'])->assertStatus(422)
            ->assertJsonPath('errors.vehiculo.0', 'Ese vehículo ya está en la lista.');
        $this->assertSame(1, DB::table('compatibilidades')->count());
    }

    public function test_valida_en_espanol(): void
    {
        $this->como('admin')->postJson("/api/repuestos/{$this->filtro}/compatibilidades", ['anio_desde' => 1900])
            ->assertStatus(422)->assertJsonValidationErrors(['marca', 'modelo', 'anio_desde'])
            ->assertJsonPath('errors.anio_desde.0', 'El campo año inicial debe estar entre 1950 y 2100.');
        $this->agregar($this->filtro, ['anio_hasta' => 2010])->assertStatus(422)
            ->assertJsonPath('errors.anio_hasta.0', 'El año final no puede ser menor que el inicial.');
        $this->como('admin')->postJson('/api/repuestos/999999/compatibilidades', self::YARIS)->assertNotFound();
    }

    public function test_quita_un_vehiculo_sin_borrarlo_de_otros(): void
    {
        $this->agregar($this->filtro)->assertNoContent();
        $this->agregar($this->bujia)->assertNoContent();
        $vehiculo = $this->lista($this->filtro)[0]['vehiculo_id'];
        $ruta = "/api/repuestos/{$this->filtro}/compatibilidades/{$vehiculo}";

        $this->como('admin')->deleteJson($ruta)->assertNoContent();
        $this->como('admin')->deleteJson($ruta)->assertNoContent();

        $this->assertSame([], $this->lista($this->filtro));
        $this->assertCount(1, $this->lista($this->bujia));
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'repuesto.compatibilidad_quitada')->count());
    }

    public function test_vendedor_y_contador_solo_miran(): void
    {
        foreach (['vendedor', 'contador'] as $rol) {
            $this->como($rol)->getJson('/api/vehiculos')->assertOk();
            $this->agregar($this->filtro, rol: $rol)->assertForbidden();
            $this->como($rol)->deleteJson("/api/repuestos/{$this->filtro}/compatibilidades/1")->assertForbidden();
        }
    }

    public function test_los_vehiculos_para_elegir_son_los_que_tienen_repuestos(): void
    {
        $this->agregar($this->filtro)->assertNoContent();
        $this->agregar($this->bujia, ['marca' => 'Kia', 'modelo' => 'Rio'])->assertNoContent();
        $this->agregar($this->bujia)->assertNoContent();
        DB::table('vehiculos')->insert(['marca' => 'Audi', 'modelo' => 'A3', 'anio_desde' => 2000]);

        $vehiculos = $this->como('vendedor')->getJson('/api/vehiculos')->assertOk()->json('vehiculos');

        $this->assertSame(['Kia Rio', 'Toyota Yaris'], array_map(fn ($v) => "{$v['marca']} {$v['modelo']}", $vehiculos));
    }

    public function test_busca_los_repuestos_que_le_sirven_a_un_auto(): void
    {
        $this->agregar($this->filtro)->assertNoContent();
        $this->agregar($this->bujia, ['modelo' => 'Corolla', 'motor' => '', 'anio_desde' => 2018, 'anio_hasta' => null])->assertNoContent();

        $this->assertSame(['Bujía', 'Filtro'], $this->sirven('auto_marca=toyota'));
        $this->assertSame(['Filtro'], $this->sirven('auto_marca=Toyota&auto_modelo=yaris&anio=2014&auto_motor=1.5'));
        $this->assertSame(['Filtro'], $this->sirven('auto_modelo=Yaris&anio=2023'));
        $this->assertSame([], $this->sirven('auto_modelo=Yaris&anio=2024'));
        $this->assertSame([], $this->sirven('auto_modelo=Yaris&auto_motor=2.0'));
        // Sin año final sigue vigente; sin motor sirve para cualquiera.
        $this->assertSame(['Bujía'], $this->sirven('auto_modelo=Corolla&anio=2090&auto_motor=1.8'));
        $this->assertSame(['Filtro'], $this->sirven('auto_marca=Toyota&q=filtro'));
        $this->assertSame([], $this->sirven('auto_motor='.urlencode('%').'&auto_modelo=Yaris'));
    }

    public function test_sin_datos_del_auto_salen_tambien_los_que_no_tienen_vehiculos(): void
    {
        $this->agregar($this->filtro)->assertNoContent();

        $this->assertSame(['Bujía', 'Filtro'], $this->sirven('auto_marca=&anio='));
    }

    public function test_un_anio_imposible_no_se_ignora(): void
    {
        $this->como('vendedor')->getJson('/api/repuestos?anio=abc')->assertStatus(422)->assertJsonValidationErrors('anio');
        $this->como('vendedor')->getJson('/api/repuestos?auto_marca[]=x')->assertStatus(422);
    }
}
