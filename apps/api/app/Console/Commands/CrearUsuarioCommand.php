<?php

namespace App\Console\Commands;

use App\Actions\Acceso\CrearUsuario;
use App\Http\Requests\Acceso\CrearUsuarioRequest;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/** Para el primer administrador: el repositorio es público y no trae claves por defecto. */
class CrearUsuarioCommand extends Command
{
    protected $signature = 'usuario:crear {usuario} {--nombre=} {--rol=admin}';

    protected $description = 'Crea un usuario pidiendo la contraseña sin mostrarla';

    public function handle(CrearUsuario $crear): int
    {
        $datos = [
            'usuario' => Str::lower($this->argument('usuario')),
            'nombre' => $this->option('nombre') ?? $this->ask('Nombre de la persona'),
            'rol' => $this->option('rol'),
            'password' => $this->secret('Contraseña (mínimo 10 caracteres)'),
        ];
        $validador = Validator::make($datos, CrearUsuarioRequest::reglas());

        if ($validador->fails()) {
            collect($validador->errors()->all())->each(fn (string $error) => $this->error($error));

            return self::FAILURE;
        }

        $crear($validador->validated(), null);
        $this->info("Usuario «{$datos['usuario']}» creado.");

        return self::SUCCESS;
    }
}
