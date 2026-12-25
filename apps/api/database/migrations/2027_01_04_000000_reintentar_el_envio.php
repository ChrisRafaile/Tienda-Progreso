<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// Cuándo toca el próximo intento, y la constancia mientras no esté guardada como archivo.
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            alter table progreso.comprobantes add column proximo_intento_en timestamptz, add column cdr_zip text;
            -- Los pendientes ya tienen índice; este es para lo respondido que falta subir al bucket.
            create index comprobantes_por_archivar on progreso.comprobantes (id)
              where xml_firmado is not null and estado_sunat in ('aceptado', 'observado', 'rechazado');
            SQL);
    }

    public function down(): void
    {
        DB::unprepared(<<<'SQL'
            drop index progreso.comprobantes_por_archivar;
            alter table progreso.comprobantes drop column proximo_intento_en, drop column cdr_zip;
            SQL);
    }
};
