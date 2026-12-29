<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use PDO;
use RuntimeException;
use Tests\TestCase;

class VivoTest extends TestCase
{
    public function test_responde_200_con_hora_de_lima_cuando_la_base_contesta(): void
    {
        $respuesta = $this->getJson('/api/vivo');

        $respuesta->assertOk()->assertJson(['ok' => true, 'base' => true]);
        $this->assertStringEndsWith('-05:00', $respuesta->json('hora'));
        $this->assertStringContainsString('no-store', $respuesta->headers->get('Cache-Control'));
    }

    public function test_responde_503_cuando_la_base_no_contesta(): void
    {
        DB::shouldReceive('select')->once()->andThrow(new RuntimeException('sin base'));

        $this->getJson('/api/vivo')->assertStatus(503)->assertJson(['ok' => false, 'base' => false]);
    }

    public function test_no_espera_medio_minuto_a_una_base_que_no_aparece(): void
    {
        $this->assertSame(5, config('database.connections.pgsql.options')[PDO::ATTR_TIMEOUT]);
    }
}
