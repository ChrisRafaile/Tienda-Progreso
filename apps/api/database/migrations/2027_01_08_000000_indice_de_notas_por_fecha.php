<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// Los reportes suman las notas de crédito por su fecha, sin mirar el ambiente de SUNAT.
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared("create index comprobantes_notas_por_fecha on progreso.comprobantes (emitido_en) where tipo = '07';");
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.comprobantes_notas_por_fecha;');
    }
};
