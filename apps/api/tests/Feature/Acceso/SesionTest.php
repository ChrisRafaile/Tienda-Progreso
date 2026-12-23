<?php

namespace Tests\Feature\Acceso;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SesionTest extends TestCase
{
    use ConUsuarios, RefreshDatabase;

    public function test_ingresa_sin_distinguir_mayusculas_y_recibe_token_y_perfil(): void
    {
        $usuario = $this->usuario('vendedor', ['usuario' => 'rosa']);

        $respuesta = $this->postJson('/api/sesion', ['usuario' => ' Rosa ', 'password' => self::CLAVE]);

        $respuesta->assertCreated()->assertExactJson([
            'token' => $respuesta->json('token'),
            'usuario' => ['id' => $usuario->id, 'nombre' => $usuario->nombre, 'usuario' => 'rosa', 'rol' => 'vendedor', 'activo' => true],
        ]);
        $this->con($respuesta->json('token'))->getJson('/api/sesion')->assertOk()->assertJsonPath('usuario.usuario', 'rosa');
    }

    public function test_clave_errada_usuario_inexistente_e_inactivo_responden_igual(): void
    {
        $this->usuario('vendedor', ['usuario' => 'rosa']);
        $this->usuario('vendedor', ['usuario' => 'baja', 'activo' => false]);

        foreach ([['rosa', 'otra-clave-123'], ['nadie', self::CLAVE], ['baja', self::CLAVE]] as [$usuario, $password]) {
            $this->postJson('/api/sesion', compact('usuario', 'password'))
                ->assertStatus(422)
                ->assertJsonPath('errors.usuario.0', 'Usuario o contraseña incorrectos.');
        }
        $this->assertSame(0, DB::table('personal_access_tokens')->count());
    }

    public function test_frena_los_intentos_repetidos(): void
    {
        foreach (range(1, 5) as $intento) {
            $this->postJson('/api/sesion', ['usuario' => 'rosa', 'password' => 'mala'])->assertStatus(422);
        }

        $this->postJson('/api/sesion', ['usuario' => 'rosa', 'password' => 'mala'])
            ->assertStatus(429)
            ->assertJsonPath('message', 'Demasiados intentos. Espera un minuto.');
    }

    public function test_cerrar_sesion_revoca_solo_ese_token(): void
    {
        $usuario = $this->usuario();
        [$caja, $celular] = [$this->token($usuario), $this->token($usuario)];

        $this->con($caja)->deleteJson('/api/sesion')->assertNoContent();

        $this->con($caja)->getJson('/api/sesion')->assertUnauthorized();
        $this->con($celular)->getJson('/api/sesion')->assertOk();
    }

    public function test_sin_token_o_caducado_no_hay_acceso(): void
    {
        $token = $this->token($this->usuario());

        $this->con(null)->getJson('/api/sesion')->assertUnauthorized();

        $this->travel(17)->hours();
        $this->con($token)->getJson('/api/sesion')->assertUnauthorized();
    }

    public function test_sin_cabecera_accept_tambien_responde_401(): void
    {
        $this->get('/api/usuarios')->assertUnauthorized();
    }

    public function test_un_usuario_desactivado_pierde_el_acceso_con_su_token_vigente(): void
    {
        $usuario = $this->usuario('vendedor');
        $token = $this->token($usuario);

        $usuario->update(['activo' => false]);

        $this->con($token)->getJson('/api/sesion')->assertUnauthorized();
    }

    public function test_audita_ingresos_sin_guardar_lo_tecleado(): void
    {
        $usuario = $this->usuario('admin', ['usuario' => 'rosa']);

        $this->postJson('/api/sesion', ['usuario' => 'rosa', 'password' => self::CLAVE])->assertCreated();
        $this->postJson('/api/sesion', ['usuario' => 'rosa', 'password' => 'secreto-mal-puesto'])->assertStatus(422);
        $this->postJson('/api/sesion', ['usuario' => 'mi-clave-real', 'password' => 'x'])->assertStatus(422);

        $filas = DB::table('auditoria')->orderBy('id')->get(['accion', 'usuario_id', 'datos']);
        $this->assertSame(['sesion.iniciada', 'sesion.fallida', 'sesion.fallida'], $filas->pluck('accion')->all());
        $this->assertSame([$usuario->id, $usuario->id, null], $filas->pluck('usuario_id')->all());
        $this->assertStringNotContainsString('mi-clave-real', $filas->pluck('datos')->implode(''));
        $this->assertStringNotContainsString('secreto', $filas->pluck('datos')->implode(''));
    }
}
