<?php

namespace Tests\Feature\Comprobantes;

use App\Models\Comprobante;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Lo que el Cron de Supabase llama cuando la base dice que hay algo pendiente. */
class TareaEnvioTest extends TestCase
{
    use ConSunat, RefreshDatabase;

    private const CLAVE_DE_TAREA = 'clave-de-tarea-solo-para-pruebas-000';

    private int $filtro;

    protected function setUp(): void
    {
        parent::setUp();
        $this->activarEnvio();
        $this->abrir();
        $this->filtro = $this->repuesto('10');
        config(['negocio.tareas_clave' => self::CLAVE_DE_TAREA]);
    }

    public function test_con_la_clave_contesta_de_inmediato_y_envia_lo_pendiente(): void
    {
        $this->boletaSinEnviar();
        Http::fake([self::SUNAT => fn () => $this->constancia()]);

        $this->llamar(self::CLAVE_DE_TAREA)->assertStatus(202)->assertExactJson(['recibido' => true]);

        Http::assertSentCount(1);
        $this->assertSame('aceptado', $this->comprobante()->estado_sunat);
    }

    /** Cloud Run sin CPU al terminar la petición: nada puede quedar para después de responder. */
    public function test_sin_envio_al_responder_la_venta_espera_y_la_tarea_envia_antes_de_contestar(): void
    {
        config(['negocio.sunat_envio_al_responder' => false]);
        Http::fake([self::SUNAT => fn () => $this->constancia()]);
        $this->boleta();

        Http::assertNothingSent();
        $this->assertSame(['pendiente', 0], [$this->comprobante()->estado_sunat, $this->comprobante()->intentos]);
        $this->assertAviso(true, 'le toca a la tarea');

        $this->llamar(self::CLAVE_DE_TAREA)->assertOk()->assertExactJson(['atendidos' => 1]);

        $this->assertSame('aceptado', $this->comprobante()->estado_sunat);
    }

    public function test_con_el_tiempo_agotado_deja_el_resto_para_la_siguiente_pasada(): void
    {
        config(['negocio.sunat_envio_al_responder' => false]);
        $this->boleta();
        $this->boleta();
        Http::fake([self::SUNAT => function () {
            $this->travel(1)->minutes();

            return $this->constancia();
        }]);

        $this->llamar(self::CLAVE_DE_TAREA)->assertExactJson(['atendidos' => 1]);

        Http::assertSentCount(1);
        $this->assertSame(1, Comprobante::where('estado_sunat', 'pendiente')->count());
    }

    public function test_sin_la_clave_correcta_no_hace_nada(): void
    {
        $this->boletaSinEnviar();

        $this->llamar(null)->assertStatus(401);
        $this->llamar('otra-clave-de-tarea-de-las-largas-000')->assertStatus(401);

        Http::assertNothingSent();
        $this->assertSame(0, $this->comprobante()->intentos);
    }

    public function test_la_sesion_de_una_persona_no_sirve_de_clave(): void
    {
        $token = $this->persona('admin')->createToken('navegador')->plainTextToken;

        $this->llamar($token)->assertStatus(401);
    }

    public function test_sin_una_clave_larga_configurada_la_ruta_no_existe(): void
    {
        foreach ([null, '', 'corta'] as $clave) {
            config(['negocio.tareas_clave' => $clave]);

            $this->llamar((string) $clave)->assertNotFound();
        }
    }

    public function test_la_base_avisa_solo_cuando_la_api_tiene_algo_que_hacer(): void
    {
        $this->assertAviso(false, 'sin comprobantes');
        $this->boletaSinEnviar();
        $this->assertAviso(true, 'pendiente sin intentar');

        $casos = [
            'pendiente que todavía espera' => [false, ['proximo_intento_en' => now()->addHour()]],
            'pendiente al que ya le toca' => [true, ['proximo_intento_en' => now()->subMinute()]],
            'enviado, a falta de constancia' => [false, ['estado_sunat' => 'enviado']],
            'aceptado sin archivar' => [true, ['estado_sunat' => 'aceptado']],
            'rechazado sin archivar' => [true, ['estado_sunat' => 'rechazado']],
            'aceptado y archivado' => [false, ['estado_sunat' => 'aceptado', 'xml_firmado' => null]],
        ];
        foreach ($casos as $caso => [$esperado, $cambios]) {
            DB::table('comprobantes')->update($cambios);
            $this->assertAviso($esperado, $caso);
        }
    }

    public function test_lo_que_quedo_en_pruebas_no_despierta_a_la_api_en_produccion(): void
    {
        $this->boletaSinEnviar();
        config(['negocio.sunat_ambiente' => 'produccion']);
        DB::table('series_comprobante')->insert(['ambiente' => 'produccion', 'tipo' => '03', 'serie' => 'B001']);
        $this->boletaSinEnviar();
        DB::table('comprobantes')->where('ambiente', 'produccion')->update(['estado_sunat' => 'aceptado', 'xml_firmado' => null]);

        $this->assertAviso(false, 'solo queda pendiente lo de pruebas');
    }

    private function boletaSinEnviar(): void
    {
        config(['negocio.sunat_clave' => null]);
        $this->boleta();
        config(['negocio.sunat_clave' => 'clave-de-prueba']);
    }

    private function llamar(?string $clave): TestResponse
    {
        $cabeceras = $clave === null ? [] : ['Authorization' => "Bearer {$clave}"];
        // Las pruebas reutilizan la sesión de la venta anterior: el cron llega sin ninguna.
        $this->app['auth']->forgetGuards();

        return $this->flushHeaders()->postJson('/api/tareas/enviar-comprobantes', [], $cabeceras);
    }

    /** La función de la base y las consultas de la API tienen que decir lo mismo. */
    private function assertAviso(bool $esperado, string $caso): void
    {
        $base = DB::selectOne('select progreso.hay_comprobantes_por_atender() as hay')->hay;
        $api = Comprobante::listosParaEnviar()->exists() || Comprobante::respondidos()->exists();

        $this->assertSame([$esperado, $esperado], [$base, $api], $caso);
    }
}
