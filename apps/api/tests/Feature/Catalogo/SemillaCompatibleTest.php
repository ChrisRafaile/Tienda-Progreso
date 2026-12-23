<?php

namespace Tests\Feature\Catalogo;

use Database\Seeders\DatosDeEjemploSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SemillaCompatibleTest extends TestCase
{
    use ConRepuestos, RefreshDatabase;

    public function test_los_repuestos_de_ejemplo_se_pueden_guardar_tal_cual(): void
    {
        $this->seed(DatosDeEjemploSeeder::class);
        $token = $this->token($this->usuario('almacenero'));

        $repuestos = $this->con($token)->getJson('/api/repuestos')->json('repuestos');
        $this->assertCount(24, $repuestos);

        foreach ($repuestos as $repuesto) {
            $campos = array_intersect_key($repuesto, array_flip(['sku', 'nombre', 'marca', 'categoria', 'ubicacion', 'codigos']));

            $this->con($token)->patchJson("/api/repuestos/{$repuesto['id']}", $campos)->assertOk();
        }
    }
}
