<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** La lista de clientes: su orden y las dos formas de buscar. */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            create index clientes_por_nombre on progreso.clientes (lower(nombre), id);
            create index clientes_nombre_trgm on progreso.clientes
              using gin (translate(lower(nombre), 'áéíóúüñ', 'aeiouun') extensions.gin_trgm_ops);
            create index clientes_por_documento on progreso.clientes (numero_documento text_pattern_ops);
        SQL);
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.clientes_por_nombre, progreso.clientes_nombre_trgm, progreso.clientes_por_documento;');
    }
};
