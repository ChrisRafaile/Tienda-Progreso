<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// Lo que el Cron de la base mira antes de llamar a la API: sin pendientes, no la despierta.
// Dice lo mismo que las consultas de `EnviarPendientes`; el ambiente en uso es el del último emitido.
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            create or replace function progreso.hay_comprobantes_por_atender() returns boolean
            language sql stable set search_path = progreso as $$
              with en_uso as (select ambiente from comprobantes order by id desc limit 1)
              select exists (
                  select 1 from comprobantes c join en_uso using (ambiente)
                  where c.xml_firmado is not null and c.estado_sunat = 'pendiente'
                    and (c.proximo_intento_en is null or c.proximo_intento_en <= now())
                ) or exists (
                  select 1 from comprobantes c join en_uso using (ambiente)
                  where c.xml_firmado is not null and c.estado_sunat in ('aceptado', 'observado', 'rechazado')
                )
            $$;
            SQL);
    }

    public function down(): void
    {
        DB::unprepared('drop function progreso.hay_comprobantes_por_atender();');
    }
};
