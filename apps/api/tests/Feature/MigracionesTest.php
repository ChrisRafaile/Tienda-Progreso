<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MigracionesTest extends TestCase
{
    use RefreshDatabase;

    public function test_migran_una_base_vacia_sin_preparar_el_esquema_a_mano(): void
    {
        DB::unprepared('drop schema progreso cascade');

        $this->artisan('migrate')->assertSuccessful();

        $this->assertNotNull(DB::scalar("select to_regclass('progreso.repuestos')"));
    }

    public function test_se_pueden_repetir_despues_de_borrar_las_tablas(): void
    {
        $this->artisan('db:wipe')->assertSuccessful();

        $this->artisan('migrate')->assertSuccessful();
    }

    public function test_la_ultima_se_puede_deshacer_y_repetir(): void
    {
        $this->artisan('migrate:rollback', ['--step' => 1])->assertSuccessful();
        $this->artisan('migrate')->assertSuccessful();
    }

    public function test_nada_queda_en_public_y_todas_las_tablas_tienen_rls(): void
    {
        $enPublic = DB::scalar("select count(*) from pg_tables where schemaname = 'public'");
        $sinRls = DB::scalar("select count(*) from pg_tables where schemaname = 'progreso' and not rowsecurity");

        $this->assertSame(0, $enPublic);
        $this->assertSame(0, $sinRls);
    }
}
