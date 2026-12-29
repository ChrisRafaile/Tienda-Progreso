<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// La nota que se emite en lugar de otra que SUNAT rechazó. Es solo el documento: el stock y el dinero se quedan en la
// primera. Cada nota se reemplaza una vez como mucho.
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            alter table progreso.comprobantes
              add column reemplaza_id bigint unique references progreso.comprobantes,
              add constraint comprobantes_reemplazo_sin_dinero check (
                reemplaza_id is null or (tipo = '07' and devolucion_medio is null and devolucion_caja_id is null)
              );
            SQL);
    }

    public function down(): void
    {
        DB::unprepared('alter table progreso.comprobantes drop constraint comprobantes_reemplazo_sin_dinero, drop column reemplaza_id;');
    }
};
