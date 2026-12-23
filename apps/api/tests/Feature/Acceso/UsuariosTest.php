<?php

namespace Tests\Feature\Acceso;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class UsuariosTest extends TestCase
{
    use ConUsuarios, RefreshDatabase;

    public static function rolesSinPermiso(): array
    {
        return [['almacenero'], ['vendedor'], ['contador']];
    }

    #[DataProvider('rolesSinPermiso')]
    public function test_solo_el_admin_gestiona_usuarios(string $rol): void
    {
        $persona = $this->usuario($rol);
        $token = $this->token($persona);

        $this->con($token)->getJson('/api/usuarios')->assertForbidden();
        $this->con($token)->postJson('/api/usuarios', [])->assertForbidden();
        $this->con($token)->patchJson("/api/usuarios/{$persona->id}", ['rol' => 'admin'])->assertForbidden();
        $this->assertSame($rol, $persona->fresh()->rol->value);
    }

    public function test_sin_sesion_no_se_lista_nada(): void
    {
        $this->getJson('/api/usuarios')->assertUnauthorized();
        $this->con($this->token($this->usuario()))->patchJson('/api/usuarios/abc', [])->assertNotFound();
    }

    public function test_lista_por_nombre_y_sin_contrasenas(): void
    {
        $admin = $this->usuario('admin', ['nombre' => 'Zoila']);
        $this->usuario('contador', ['nombre' => 'Ana']);

        $respuesta = $this->con($this->token($admin))->getJson('/api/usuarios')->assertOk();

        $this->assertSame(['Ana', 'Zoila'], array_column($respuesta->json('usuarios'), 'nombre'));
        $this->assertStringNotContainsString('password', $respuesta->getContent());
    }

    public function test_crea_un_usuario_que_puede_ingresar(): void
    {
        $token = $this->token($this->usuario());
        $datos = ['nombre' => 'Luis Ramos', 'usuario' => 'LRamos', 'password' => 'una-clave-larga', 'rol' => 'almacenero'];

        $this->con($token)->postJson('/api/usuarios', $datos)
            ->assertCreated()->assertJsonPath('usuario.usuario', 'lramos');

        $this->assertNotSame('una-clave-larga', DB::table('usuarios')->where('usuario', 'lramos')->value('password'));
        $this->con(null)->postJson('/api/sesion', ['usuario' => 'lramos', 'password' => 'una-clave-larga'])->assertCreated();
    }

    public function test_valida_los_datos_en_espanol(): void
    {
        $admin = $this->usuario('admin', ['usuario' => 'jefa']);

        $this->con($this->token($admin))
            ->postJson('/api/usuarios', ['nombre' => '', 'usuario' => 'JEFA', 'password' => 'corta', 'rol' => 'dueño'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['nombre', 'usuario', 'password', 'rol'])
            ->assertJsonPath('errors.usuario.0', 'Ese usuario ya existe.')
            ->assertJsonPath('message', 'Falta el campo nombre. (y 3 errores más)');
    }

    public function test_cambiar_clave_o_desactivar_cierra_sus_sesiones(): void
    {
        $token = $this->token($this->usuario());
        foreach ([['password' => 'clave-nueva-456'], ['activo' => false]] as $cambio) {
            $persona = $this->usuario('vendedor');
            $suyo = $this->token($persona);

            $this->con($token)->patchJson("/api/usuarios/{$persona->id}", $cambio)->assertOk();

            $this->con($suyo)->getJson('/api/sesion')->assertUnauthorized();
            $this->assertSame(0, $persona->tokens()->count());
        }
    }

    public function test_al_cambiar_su_propia_clave_conserva_la_sesion_actual(): void
    {
        $admin = $this->usuario();
        [$actual, $otra] = [$this->token($admin), $this->token($admin)];

        $this->con($actual)->patchJson("/api/usuarios/{$admin->id}", ['password' => 'clave-nueva-456'])->assertOk();

        $this->con($actual)->getJson('/api/sesion')->assertOk();
        $this->con($otra)->getJson('/api/sesion')->assertUnauthorized();
    }

    public function test_no_deja_el_sistema_sin_un_admin_activo(): void
    {
        $admin = $this->usuario();
        $token = $this->token($admin);

        foreach ([['rol' => 'vendedor'], ['activo' => false]] as $cambio) {
            $this->con($token)->patchJson("/api/usuarios/{$admin->id}", $cambio)
                ->assertStatus(422)->assertJsonValidationErrors(array_keys($cambio));
        }

        $this->usuario('admin');
        $this->con($token)->patchJson("/api/usuarios/{$admin->id}", ['rol' => 'vendedor'])->assertOk();
    }

    public function test_audita_altas_y_cambios_sin_claves(): void
    {
        $admin = $this->usuario();
        $token = $this->token($admin);
        $nuevo = ['nombre' => 'Luis', 'usuario' => 'luis', 'password' => 'una-clave-larga', 'rol' => 'vendedor'];

        $id = $this->con($token)->postJson('/api/usuarios', $nuevo)->json('usuario.id');
        $this->con($token)->patchJson("/api/usuarios/{$id}", ['rol' => 'contador', 'password' => 'otra-clave-larga']);

        $filas = DB::table('auditoria')->where('entidad', 'usuario')->orderBy('id')->get();
        $this->assertSame(['usuario.creado', 'usuario.actualizado'], $filas->pluck('accion')->all());
        $this->assertSame([$admin->id, $admin->id], $filas->pluck('usuario_id')->all());
        $this->assertStringNotContainsString('clave-larga', $filas->pluck('datos')->implode(''));
    }
}
