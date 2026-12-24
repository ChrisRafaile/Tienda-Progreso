<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Para que los listados sigan el orden que muestran sin recorrer la tabla entera. */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            create index repuestos_por_nombre on progreso.repuestos (nombre, id) where activo;
            create index compras_recientes on progreso.compras (fecha_emision desc, id desc);
            -- Los que esperan factura son pocos entre todo el kardex.
            create index movimientos_stock_ingresos on progreso.movimientos_stock (id) where tipo = 'ingreso_rapido';
        SQL);
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.repuestos_por_nombre, progreso.compras_recientes, progreso.movimientos_stock_ingresos;');
    }
};
