<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Un ingreso rápido mal digitado se anula con otro movimiento: el kardex no se edita.
 * Usa `regulariza_id`, que es único, así que un ingreso se anula o se factura, una sola vez.
 */
return new class extends Migration
{
    private const TIPOS = "'saldo_inicial', 'compra', 'venta', 'ajuste', 'devolucion', 'anulacion_compra', "
        ."'anulacion_venta', 'ingreso_rapido', 'regularizacion'";

    public function up(): void
    {
        $tipos = self::TIPOS.", 'anulacion_ingreso'";

        DB::unprepared(<<<SQL
            alter table progreso.movimientos_stock
              drop constraint movimientos_stock_tipo_check,
              drop constraint movimientos_stock_check7,
              add constraint movimientos_stock_tipo_check check (tipo in ({$tipos})),
              add constraint movimientos_stock_anula_o_regulariza
                check ((tipo in ('regularizacion', 'anulacion_ingreso')) = (regulariza_id is not null)),
              add constraint movimientos_stock_anulacion check (tipo <> 'anulacion_ingreso' or (
                cantidad < 0 and compra_detalle_id is null and motivo is not null and length(btrim(motivo)) >= 5));

            create or replace function progreso.validar_anulacion_ingreso() returns trigger
            language plpgsql set search_path = progreso as \$\$
            begin
              perform 1 from movimientos_stock m
               where m.id = new.regulariza_id and m.tipo = 'ingreso_rapido' and m.cantidad = -new.cantidad
                 and m.repuesto_id = new.repuesto_id;
              if not found then
                raise exception 'La anulación debe descontar un ingreso rápido completo del mismo repuesto';
              end if;
              return new;
            end \$\$;

            create trigger movimientos_stock_anula before insert on progreso.movimientos_stock
              for each row when (new.tipo = 'anulacion_ingreso') execute function progreso.validar_anulacion_ingreso();
        SQL);
    }

    /** Si ya hay anulaciones, falla: el kardex no se puede borrar. */
    public function down(): void
    {
        $tipos = self::TIPOS;

        DB::unprepared(<<<SQL
            drop trigger movimientos_stock_anula on progreso.movimientos_stock;
            drop function progreso.validar_anulacion_ingreso();
            alter table progreso.movimientos_stock
              drop constraint movimientos_stock_anulacion,
              drop constraint movimientos_stock_anula_o_regulariza,
              drop constraint movimientos_stock_tipo_check,
              add constraint movimientos_stock_tipo_check check (tipo in ({$tipos})),
              add constraint movimientos_stock_check7 check ((tipo = 'regularizacion') = (regulariza_id is not null));
        SQL);
    }
};
