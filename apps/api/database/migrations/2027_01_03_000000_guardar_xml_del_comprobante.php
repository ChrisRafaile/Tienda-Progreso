<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** El XML firmado nace en la misma transacción que la venta; aquí espera hasta guardarse como archivo. */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared('alter table progreso.comprobantes add column xml_firmado text;');
    }

    public function down(): void
    {
        DB::unprepared('alter table progreso.comprobantes drop column xml_firmado;');
    }
};
