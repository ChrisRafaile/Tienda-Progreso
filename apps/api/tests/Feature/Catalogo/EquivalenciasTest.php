<?php

namespace Tests\Feature\Catalogo;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EquivalenciasTest extends TestCase
{
    use ConRepuestos, RefreshDatabase;

    private int $a;

    private int $b;

    private int $c;

    protected function setUp(): void
    {
        parent::setUp();

        [$this->a, $this->b, $this->c] = array_map(
            fn (string $nombre) => $this->crear(['nombre' => $nombre])['id'],
            ['Alfa', 'Bravo', 'Carlos'],
        );
    }

    private function enlazar(int $uno, int $otro, string $rol = 'almacenero')
    {
        return $this->como($rol)->postJson("/api/repuestos/{$uno}/equivalencias", ['repuesto_id' => $otro]);
    }

    private function sustitutos(int $repuesto, string $rol = 'vendedor'): array
    {
        return array_column(
            $this->como($rol)->getJson("/api/repuestos/{$repuesto}/equivalencias")->assertOk()->json('equivalentes'),
            'nombre',
        );
    }

    private function darStock(int $repuesto, int $cantidad): void
    {
        DB::table('movimientos_stock')->insert([
            'repuesto_id' => $repuesto,
            'tipo' => 'saldo_inicial',
            'cantidad' => $cantidad,
            'costo_unitario' => 10,
            'usuario_id' => $this->usuario('almacenero')->id,
        ]);
    }

    public function test_el_enlace_se_ve_desde_los_dos_lados(): void
    {
        $this->enlazar($this->b, $this->a)->assertNoContent();

        $this->assertSame(['Bravo'], $this->sustitutos($this->a));
        $this->assertSame(['Alfa'], $this->sustitutos($this->b));
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'repuesto.equivalencia_agregada')->count());
    }

    public function test_solo_cuentan_los_enlaces_directos(): void
    {
        $this->enlazar($this->a, $this->b)->assertNoContent();
        $this->enlazar($this->b, $this->c)->assertNoContent();

        $this->assertSame(['Bravo'], $this->sustitutos($this->a));
        $this->assertSame(['Alfa', 'Carlos'], $this->sustitutos($this->b));
        $this->assertSame(['Bravo'], $this->sustitutos($this->c));
    }

    public function test_un_repuesto_no_es_equivalente_de_si_mismo(): void
    {
        $this->enlazar($this->a, $this->a)->assertStatus(422)
            ->assertJsonPath('errors.repuesto_id.0', 'Un repuesto no puede ser equivalente de sí mismo.');
    }

    public function test_no_repite_un_enlace_en_ningun_sentido(): void
    {
        $this->enlazar($this->a, $this->b)->assertNoContent();

        foreach ([[$this->a, $this->b], [$this->b, $this->a]] as [$uno, $otro]) {
            $this->enlazar($uno, $otro)->assertStatus(422)
                ->assertJsonPath('errors.repuesto_id.0', 'Esos dos repuestos ya están enlazados.');
        }
        $this->assertSame(1, DB::table('equivalencias')->count());
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'repuesto.equivalencia_agregada')->count());
    }

    public function test_rechaza_repuestos_que_no_existen(): void
    {
        $this->enlazar($this->a, 999999)->assertStatus(422)->assertJsonValidationErrors('repuesto_id');
        $this->como('admin')->postJson("/api/repuestos/{$this->a}/equivalencias", [])
            ->assertStatus(422)->assertJsonValidationErrors('repuesto_id');
        $this->como('admin')->getJson('/api/repuestos/999999/equivalencias')->assertNotFound();
    }

    public function test_quitar_funciona_desde_cualquiera_de_los_dos(): void
    {
        $this->enlazar($this->a, $this->b)->assertNoContent();

        $this->como('admin')->deleteJson("/api/repuestos/{$this->b}/equivalencias/{$this->a}")->assertNoContent();
        $this->como('admin')->deleteJson("/api/repuestos/{$this->b}/equivalencias/{$this->a}")->assertNoContent();

        $this->assertSame([], $this->sustitutos($this->a));
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'repuesto.equivalencia_quitada')->count());
    }

    public function test_vendedor_y_contador_solo_miran(): void
    {
        foreach (['vendedor', 'contador'] as $rol) {
            $this->sustitutos($this->a, $rol);
            $this->enlazar($this->a, $this->b, $rol)->assertForbidden();
            $this->como($rol)->deleteJson("/api/repuestos/{$this->a}/equivalencias/{$this->b}")->assertForbidden();
        }
    }

    public function test_sin_sesion_no_hay_equivalencias(): void
    {
        $this->app['auth']->forgetGuards();

        $this->withHeaders(['Authorization' => ''])->getJson("/api/repuestos/{$this->a}/equivalencias")->assertUnauthorized();
    }

    public function test_el_vendedor_tampoco_ve_aqui_el_costo(): void
    {
        $this->enlazar($this->a, $this->b)->assertNoContent();
        $ruta = "/api/repuestos/{$this->a}/equivalencias";

        $this->assertArrayNotHasKey('costo_promedio', $this->como('vendedor')->getJson($ruta)->json('equivalentes.0'));
        $this->assertArrayHasKey('costo_promedio', $this->como('contador')->getJson($ruta)->json('equivalentes.0'));
    }

    public function test_primero_los_que_tienen_stock_y_al_final_los_de_baja(): void
    {
        $d = $this->crear(['nombre' => 'Delta'])['id'];
        foreach ([$this->b, $this->c, $d] as $otro) {
            $this->enlazar($this->a, $otro)->assertNoContent();
        }
        $this->darStock($this->b, 5);
        $this->darStock($d, 2);
        $this->como('admin')->patchJson("/api/repuestos/{$this->b}", ['activo' => false])->assertOk();

        $this->assertSame(['Delta', 'Carlos', 'Bravo'], $this->sustitutos($this->a));
    }
}
