<?php

namespace App\Database;

use Illuminate\Database\Migrations\DatabaseMigrationRepository;

/** La tabla `migrations` se crea antes de la primera migración: el esquema ya debe existir. */
class RepositorioDeMigraciones extends DatabaseMigrationRepository
{
    public function createRepository(): void
    {
        $conexion = $this->getConnection();
        $esquema = $conexion->getConfig('search_path');

        $conexion->statement('create schema if not exists '.$conexion->getSchemaGrammar()->wrap($esquema));

        parent::createRepository();
    }
}
