<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** El índice guarda solo lo que se avisa (con mínimo puesto) y ya en el orden de la lista. */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared('drop index progreso.repuestos_criticos;
            create index repuestos_criticos on progreso.repuestos ((stock_actual / stock_minimo), nombre, id)
            where activo and stock_minimo > 0 and stock_actual <= stock_minimo;');
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.repuestos_criticos;
            create index repuestos_criticos on progreso.repuestos (stock_actual)
            where activo and stock_actual <= stock_minimo;');
    }
};
