<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Acceso\ConUsuarios;
use Tests\TestCase;

class ZonaHorariaTest extends TestCase
{
    use ConUsuarios, RefreshDatabase;

    public function test_los_instantes_se_guardan_bien_aunque_el_servidor_no_este_en_utc(): void
    {
        $this->assertSame('UTC', DB::scalar('show timezone'));

        $usuario = $this->usuario();
        $desfase = DB::scalar('select abs(extract(epoch from (now() - created_at))) from usuarios where id = ?', [$usuario->id]);

        $this->assertLessThan(120, $desfase);
    }
}
