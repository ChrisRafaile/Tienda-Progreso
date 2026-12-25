<?php

namespace Tests\Feature\Tienda;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Acceso\ConUsuarios;
use Tests\TestCase;

class TiendaTest extends TestCase
{
    use ConUsuarios, RefreshDatabase;

    // Emisor ficticio: los datos reales se cargan en la base, nunca aquí.
    private const DATOS = [
        'ruc' => '20000001016', 'razon_social' => 'Repuestos de Ejemplo E.I.R.L.', 'nombre_comercial' => 'Tienda de Ejemplo',
        'direccion_fiscal' => 'Av. de Ejemplo 101', 'ubigeo' => '150101',
    ];

    private function como(string $rol = 'admin'): static
    {
        return $this->con($this->token($this->usuario($rol)));
    }

    public function test_al_principio_no_hay_datos_y_el_ambiente_es_de_pruebas(): void
    {
        $this->como()->getJson('/api/tienda')->assertOk()->assertExactJson(['tienda' => null, 'ambiente' => 'beta']);
    }

    public function test_guarda_los_datos_y_al_volver_a_guardar_los_reemplaza(): void
    {
        $this->como()->putJson('/api/tienda', self::DATOS)->assertOk()->assertExactJson(['tienda' => self::DATOS]);
        $this->como()->putJson('/api/tienda', [...self::DATOS, 'nombre_comercial' => 'Otro nombre'])->assertOk();

        $this->como()->getJson('/api/tienda')->assertJsonPath('tienda.nombre_comercial', 'Otro nombre');
        $this->assertSame(1, DB::table('configuracion_empresa')->count());
        $this->assertSame(2, DB::table('auditoria')->where('accion', 'tienda.guardada')->count());
    }

    public function test_exige_datos_validos(): void
    {
        $this->como()->putJson('/api/tienda', [])->assertStatus(422)
            ->assertJsonValidationErrors(['ruc', 'razon_social', 'nombre_comercial', 'direccion_fiscal', 'ubigeo']);
        $this->como()->putJson('/api/tienda', [...self::DATOS, 'ruc' => '20000001017', 'ubigeo' => '1501'])
            ->assertStatus(422)->assertJsonValidationErrors(['ruc', 'ubigeo']);
    }

    public function test_solo_el_admin(): void
    {
        foreach (['almacenero', 'vendedor', 'contador'] as $rol) {
            $this->como($rol)->getJson('/api/tienda')->assertForbidden();
            $this->como($rol)->putJson('/api/tienda', self::DATOS)->assertForbidden();
        }
    }
}
