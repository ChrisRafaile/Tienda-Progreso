<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Para corregir un borrador tal como se escribió (con o sin IGV) y para que anular una compra
 * pueda devolver el costo promedio que había antes.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            alter table progreso.compras add column precios_con_igv boolean not null default false;
            alter table progreso.compra_detalles
              add column precio_unitario numeric(12,4) check (precio_unitario >= 0),
              add column costo_promedio_previo numeric(12,4);
        SQL);
    }

    public function down(): void
    {
        DB::unprepared(<<<'SQL'
            alter table progreso.compra_detalles drop column precio_unitario, drop column costo_promedio_previo;
            alter table progreso.compras drop column precios_con_igv;
        SQL);
    }
};
