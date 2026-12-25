<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Cuánto de las rebajas de una venta vino de redondear el efectivo, y un índice para cada filtro
 * de la lista de ventas.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared("alter table progreso.ventas add column redondeo numeric(12,2) not null default 0 check (redondeo >= 0);
            create index ventas_vendedor on progreso.ventas (vendedor_id, created_at);
            create index ventas_anuladas on progreso.ventas (created_at) where estado = 'anulada';
            create index venta_pagos_medio on progreso.venta_pagos (medio, venta_id);");
    }

    public function down(): void
    {
        DB::unprepared('drop index progreso.venta_pagos_medio;
            drop index progreso.ventas_anuladas;
            drop index progreso.ventas_vendedor;
            alter table progreso.ventas drop column redondeo;');
    }
};
