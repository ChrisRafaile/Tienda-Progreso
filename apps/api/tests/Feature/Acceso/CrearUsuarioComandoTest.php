<?php

namespace Tests\Feature\Acceso;

use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CrearUsuarioComandoTest extends TestCase
{
    use ConUsuarios, RefreshDatabase;

    public function test_crea_el_primer_admin_pidiendo_la_clave_sin_mostrarla(): void
    {
        $this->artisan('usuario:crear', ['usuario' => 'Jefa', '--nombre' => 'La Jefa'])
            ->expectsQuestion('Contraseña (mínimo 10 caracteres)', 'una-clave-larga')
            ->assertSuccessful();

        $usuario = Usuario::sole();
        $this->assertSame(['jefa', 'admin', true], [$usuario->usuario, $usuario->rol->value, $usuario->activo]);
    }

    public function test_rechaza_una_clave_corta_o_un_usuario_repetido(): void
    {
        $this->usuario('admin', ['usuario' => 'jefa']);

        foreach ([['otra', 'corta'], ['jefa', 'una-clave-larga']] as [$usuario, $clave]) {
            $this->artisan('usuario:crear', ['usuario' => $usuario, '--nombre' => 'X'])
                ->expectsQuestion('Contraseña (mínimo 10 caracteres)', $clave)
                ->assertFailed();
        }
        $this->assertSame(1, Usuario::count());
    }
}
