<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** El historial de cajas se filtra y ordena por el momento de apertura. */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared('create index sesiones_caja_apertura on progreso.sesiones_caja (abierta_en);');
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.sesiones_caja_apertura;');
    }
};
