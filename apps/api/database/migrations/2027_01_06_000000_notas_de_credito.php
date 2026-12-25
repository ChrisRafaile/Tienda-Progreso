<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// El motivo que se declara, cómo se devolvió el dinero y en qué caja se anotó. Una nota espera a que SUNAT tenga el
// comprobante que corrige, y el cron no debe despertar a la API por una que todavía espera.
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            alter table progreso.comprobantes
              add column motivo_texto text check (motivo_texto is null or tipo = '07'),
              add column devolucion_medio text check (devolucion_medio in ('efectivo', 'yape', 'plin', 'tarjeta', 'deposito')),
              add column devolucion_caja_id bigint references progreso.sesiones_caja;
            create index comprobantes_devolucion_caja on progreso.comprobantes (devolucion_caja_id) where devolucion_caja_id is not null;
            create index comprobantes_referencia on progreso.comprobantes (referencia_id) where referencia_id is not null;
            create index nota_credito_detalles_linea on progreso.nota_credito_detalles (venta_detalle_id);
            SQL);
        $this->porAtender("and (c.tipo <> '07' or exists (select 1 from comprobantes r
              where r.id = c.referencia_id and r.estado_sunat in ('aceptado', 'observado', 'enviado')))");
    }

    public function down(): void
    {
        $this->porAtender('');
        DB::unprepared('drop index progreso.nota_credito_detalles_linea;
            drop index progreso.comprobantes_referencia;
            drop index progreso.comprobantes_devolucion_caja;
            alter table progreso.comprobantes drop column devolucion_caja_id, drop column devolucion_medio, drop column motivo_texto;');
    }

    /** Dice lo mismo que las consultas de `EnviarPendientes`. */
    private function porAtender(string $esperando): void
    {
        DB::unprepared(<<<SQL
            create or replace function progreso.hay_comprobantes_por_atender() returns boolean
            language sql stable set search_path = progreso as \$\$
              with en_uso as (select ambiente from comprobantes order by id desc limit 1)
              select exists (
                  select 1 from comprobantes c join en_uso using (ambiente)
                  where c.xml_firmado is not null and c.estado_sunat = 'pendiente'
                    and (c.proximo_intento_en is null or c.proximo_intento_en <= now()) {$esperando}
                ) or exists (
                  select 1 from comprobantes c join en_uso using (ambiente)
                  where c.xml_firmado is not null and c.estado_sunat in ('aceptado', 'observado', 'rechazado')
                )
            \$\$;
            SQL);
    }
};
