<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// La lista de comprobantes: su orden y sus filtros. Los pendientes ya tenían el suyo.
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            create index comprobantes_por_fecha on progreso.comprobantes (ambiente, emitido_en desc, id desc);
            create index comprobantes_por_tipo on progreso.comprobantes (ambiente, tipo, emitido_en desc, id desc);
            create index comprobantes_con_reparos on progreso.comprobantes (ambiente, estado_sunat, emitido_en desc, id desc)
              where estado_sunat in ('observado', 'rechazado');
            create index comprobantes_por_numero on progreso.comprobantes (numero);
            create index comprobantes_por_documento on progreso.comprobantes (cliente_documento text_pattern_ops);
            create index comprobantes_cliente_trgm on progreso.comprobantes
              using gin (translate(lower(cliente_nombre), 'áéíóúüñ', 'aeiouun') extensions.gin_trgm_ops);
        SQL);
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.comprobantes_por_fecha, progreso.comprobantes_por_tipo,
            progreso.comprobantes_con_reparos, progreso.comprobantes_por_numero,
            progreso.comprobantes_por_documento, progreso.comprobantes_cliente_trgm;');
    }
};
