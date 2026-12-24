<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Qué repuestos ya se contaron, una sola vez cada uno. El kardex no basta: no admite
 * movimientos en cero, y contar cero (o justo lo que había) también es contar.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            create table progreso.conteos_iniciales (
              repuesto_id  bigint primary key references progreso.repuestos,
              cantidad     numeric(12,3) not null check (cantidad >= 0),
              stock_previo numeric(12,3) not null,          -- lo que decía el sistema al contar
              usuario_id   bigint not null references progreso.usuarios,
              created_at   timestamptz not null default now()
            );
            alter table progreso.conteos_iniciales enable row level security;

            create trigger conteos_iniciales_inmutable before update or delete on progreso.conteos_iniciales
              for each row execute function progreso.prohibir_cambios();
            create trigger conteos_iniciales_sin_vaciar before truncate on progreso.conteos_iniciales
              for each statement execute function progreso.prohibir_cambios();
        SQL);
    }

    /** Los movimientos de saldo inicial quedan en el kardex. */
    public function down(): void
    {
        DB::unprepared('drop table progreso.conteos_iniciales;');
    }
};
