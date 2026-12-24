<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** El kardex filtra por fechas los movimientos de un repuesto, que crecen sin parar. */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared('create index movimientos_stock_repuesto_fecha on progreso.movimientos_stock (repuesto_id, created_at);');
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.movimientos_stock_repuesto_fecha;');
    }
};
