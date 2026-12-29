-- Comprueba las reglas del esquema sobre una base recién migrada. Todo se deshace al final.
--   (en apps/api)  php artisan migrate:fresh && psql -v ON_ERROR_STOP=1 -f ../../docs/database/pruebas.sql
begin;
set local search_path = progreso, extensions;

create function pg_temp.debe_fallar(sentencia text, caso text) returns void language plpgsql as $$
begin
  begin
    execute sentencia;
  exception when others then
    raise notice 'OK rechaza: %  [%]', caso, sqlerrm;
    return;
  end;
  raise exception 'FALLA: se aceptó %', caso;
end $$;

create function pg_temp.afirmar(condicion boolean, caso text) returns void language plpgsql as $$
begin
  if condicion is not true then raise exception 'FALLA: %', caso; end if;
  raise notice 'OK cumple: %', caso;
end $$;

insert into usuarios (nombre, usuario, password, rol) values ('Prueba', 'prueba', 'x', 'admin');
insert into marcas (nombre) values ('Marca de prueba');
insert into repuestos (sku, nombre, marca_id, precio_venta) values ('FIL-001', 'Filtro de aceite', 1, 25.00);
insert into repuesto_codigos (repuesto_id, tipo, codigo) values (1, 'oem', '90915-yzz d1');
select pg_temp.afirmar((select codigo_normalizado from repuesto_codigos) = '90915YZZD1', 'el OEM se busca sin guiones ni espacios');

insert into movimientos_stock (repuesto_id, tipo, cantidad, usuario_id) values (1, 'saldo_inicial', 5, 1);
insert into movimientos_stock (repuesto_id, tipo, cantidad, motivo, usuario_id) values (1, 'ajuste', -2, 'conteo físico', 1);
select pg_temp.afirmar((select stock_actual from repuestos) = 3, 'el kardex mueve el stock');
select pg_temp.afirmar((select stock_resultante from movimientos_stock order by id desc limit 1) = 3, 'el kardex guarda el saldo');
select pg_temp.debe_fallar($q$insert into movimientos_stock (repuesto_id,tipo,cantidad,motivo,usuario_id) values (1,'ajuste',-9,'conteo físico',1)$q$, 'stock negativo');
select pg_temp.debe_fallar($q$insert into movimientos_stock (repuesto_id,tipo,cantidad,usuario_id) values (1,'ajuste',1,1)$q$, 'ajuste sin motivo');
select pg_temp.debe_fallar($q$update movimientos_stock set cantidad = 1$q$, 'editar el kardex');
select pg_temp.debe_fallar($q$delete from movimientos_stock$q$, 'borrar el kardex');
select pg_temp.debe_fallar($q$truncate movimientos_stock$q$, 'vaciar el kardex');
select pg_temp.debe_fallar($q$truncate auditoria$q$, 'vaciar la auditoría');
select pg_temp.debe_fallar($q$update repuestos set stock_actual = 999$q$, 'escribir el stock sin kardex');
select pg_temp.debe_fallar($q$insert into repuestos (sku,nombre,marca_id,precio_venta,stock_actual) values ('X-1','x',1,1,50)$q$, 'repuesto nuevo con stock');
update repuestos set nombre = 'Filtro de aceite largo';
select pg_temp.afirmar((select nombre from repuestos) = 'Filtro de aceite largo', 'el resto del repuesto sí se edita');

insert into sesiones_caja (abierta_por, monto_inicial) values (1, 100);
select pg_temp.debe_fallar($q$insert into sesiones_caja (abierta_por, monto_inicial) values (1, 50)$q$, 'dos cajas abiertas');
select pg_temp.debe_fallar($q$insert into ventas (vendedor_id, total) values (1, 0)$q$, 'venta sin caja');
insert into ventas (sesion_caja_id, vendedor_id, op_gravada, igv, total) values (1, 1, 21.19, 3.81, 25.00);
select pg_temp.debe_fallar($q$insert into ventas (sesion_caja_id,vendedor_id,op_gravada,igv,total) values (1,1,21.19,3.81,26)$q$, 'total que no cuadra');
insert into sesiones_caja (abierta_por, monto_inicial, cerrada_por, cerrada_en, monto_contado, monto_esperado)
  values (1, 0, 1, now(), 0, 0);
select pg_temp.debe_fallar($q$insert into ventas (sesion_caja_id,vendedor_id,total) select id,1,0 from sesiones_caja where cerrada_en is not null$q$, 'venta en caja cerrada');
select pg_temp.debe_fallar($q$update ventas set sesion_caja_id = (select id from sesiones_caja where cerrada_en is not null)$q$, 'mover una venta a caja cerrada');
select pg_temp.debe_fallar($q$insert into movimientos_caja (sesion_caja_id,tipo,monto,motivo,usuario_id) select id,'ingreso',10,'prueba de caja',1 from sesiones_caja where cerrada_en is not null$q$, 'movimiento en caja cerrada');

insert into series_comprobante (ambiente, tipo, serie) values ('beta', '01', 'F001'), ('beta', '03', 'B001');
select pg_temp.debe_fallar($q$insert into series_comprobante (ambiente,tipo,serie) values ('beta','01','B002')$q$, 'factura con serie B');
prepare boleta(bigint) as
  insert into comprobantes (venta_id, ambiente, tipo, serie, numero, cliente_tipo_documento, cliente_nombre,
                            op_gravada, op_exonerada, op_inafecta, igv, total)
  values ((select id from ventas), 'beta', '03', 'B001', $1, '0', 'Varios', 21.19, 0, 0, 3.81, 25.00);
execute boleta(1);
select pg_temp.debe_fallar('execute boleta(2)', 'dos comprobantes vigentes para una venta');
update comprobantes set estado_sunat = 'rechazado';
execute boleta(2);
select pg_temp.afirmar((select count(*) from comprobantes) = 2, 'tras un rechazo se emite con número nuevo');
select pg_temp.debe_fallar($q$insert into comprobantes (venta_id,ambiente,tipo,serie,numero,cliente_tipo_documento,cliente_documento,cliente_nombre,op_gravada,op_exonerada,op_inafecta,igv,total) values ((select id from ventas),'beta','01','F001',1,'1','12345678','X',21.19,0,0,3.81,25)$q$, 'factura a un DNI');
select pg_temp.debe_fallar($q$insert into clientes (tipo_documento, nombre) values ('6', 'Sin RUC')$q$, 'cliente RUC sin número');

-- Ingreso rápido: mercadería que llegó y todavía no tiene factura cargada.
insert into proveedores (ruc, razon_social, nombre_comercial, direccion, dias_credito, dias_entrega)
  values ('20000001016', 'Proveedor de prueba', 'Prueba', 'Av. Ejemplo 1', 30, 2);
insert into repuestos (sku, nombre, marca_id, precio_venta) values ('BUJ-001', 'Bujía', 1, 10.00);
create temp view bujia as select id from progreso.repuestos where sku = 'BUJ-001';
select pg_temp.debe_fallar($q$insert into movimientos_stock (repuesto_id,tipo,cantidad,usuario_id) select id,'ingreso_rapido',5,1 from bujia$q$, 'ingreso rápido sin motivo');
insert into movimientos_stock (repuesto_id, tipo, cantidad, motivo, usuario_id) select id, 'ingreso_rapido', 5, 'llegó hoy sin factura', 1 from bujia;
select pg_temp.afirmar((select stock_actual from repuestos where sku = 'BUJ-001') = 5, 'el ingreso rápido da stock al instante');
select pg_temp.debe_fallar($q$insert into movimientos_stock (repuesto_id,tipo,cantidad,motivo,usuario_id) select id,'ingreso_rapido',-1,'llegó hoy',1 from bujia$q$, 'ingreso rápido negativo');

-- Cuando llega la factura: entra la compra y se descuenta el ingreso provisional.
insert into compras (proveedor_id, tipo_documento, serie, numero, fecha_emision, usuario_id) values (1, '01', 'F001', '1', current_date, 1);
insert into compra_detalles (compra_id, repuesto_id, cantidad, costo_unitario, total) select 1, id, 8, 4, 32 from bujia;
insert into movimientos_stock (repuesto_id, tipo, cantidad, compra_detalle_id, usuario_id) select id, 'compra', 8, 1, 1 from bujia;
select pg_temp.debe_fallar($q$insert into movimientos_stock (repuesto_id,tipo,cantidad,compra_detalle_id,usuario_id) select id,'regularizacion',-5,1,1 from bujia$q$, 'regularizar sin decir qué ingreso');
prepare regularizar(numeric) as
  insert into movimientos_stock (repuesto_id, tipo, cantidad, compra_detalle_id, regulariza_id, usuario_id)
  select b.id, 'regularizacion', $1, 1, m.id, 1 from bujia b join movimientos_stock m on m.repuesto_id = b.id and m.tipo = 'ingreso_rapido';
select pg_temp.debe_fallar('execute regularizar(-4)', 'regularizar otra cantidad');
execute regularizar(-5);
select pg_temp.afirmar((select stock_actual from repuestos where sku = 'BUJ-001') = 8, 'la factura no duplica el ingreso rápido');
select pg_temp.debe_fallar('execute regularizar(-5)', 'regularizar dos veces el mismo ingreso');

-- Documento del cliente en el comprobante, notas de crédito y comunicación de baja.
insert into ventas (sesion_caja_id, vendedor_id, total) select id, 1, 0 from sesiones_caja where cerrada_en is null;
create temp view venta2 as select max(id) as id from progreso.ventas;
prepare emitir(text, text, bigint, text, text, bigint) as
  insert into comprobantes (venta_id, ambiente, tipo, serie, numero, cliente_tipo_documento, cliente_documento, cliente_nombre,
                            referencia_id, motivo_nc, op_gravada, op_exonerada, op_inafecta, igv, total)
  select id, 'beta', $1, $2, $3, $4, $5, 'Cliente', $6, case when $6 is not null then '01' end, 0, 0, 0, 0, 0 from venta2;
select pg_temp.debe_fallar($q$execute emitir('03','B001',10,'1','1234567',null)$q$, 'comprobante con DNI de 7 dígitos');
select pg_temp.debe_fallar($q$execute emitir('03','B001',10,'1',null,null)$q$, 'comprobante con DNI vacío');
select pg_temp.debe_fallar($q$execute emitir('01','F001',1,'6','2000000101',null)$q$, 'factura con RUC de 10 dígitos');
select pg_temp.debe_fallar($q$execute emitir('03','B001',10,'9','1',null)$q$, 'tipo de documento desconocido');
execute emitir('01', 'F001', 1, '6', '20000001016', null);

select pg_temp.debe_fallar($q$insert into series_comprobante (ambiente,tipo,serie) values ('beta','07','F002')$q$, 'nota de crédito con serie de factura');
insert into series_comprobante (ambiente, tipo, serie) values ('beta', '07', 'FC01'), ('beta', '07', 'BC01');
create temp view factura as select id from progreso.comprobantes where serie = 'F001';
create temp view boleta_vigente as select id from progreso.comprobantes where serie = 'B001' and numero = 2;
select pg_temp.debe_fallar(format($q$execute emitir('07','FC01',1,'6','20000001016',%s)$q$, (select id from boleta_vigente)), 'nota FC sobre una boleta');
select pg_temp.debe_fallar(format($q$execute emitir('07','BC01',1,'6','20000001016',%s)$q$, (select id from factura)), 'nota BC sobre una factura');
select format($q$execute emitir('07','FC01',1,'6','20000001016',%s)$q$, id) from factura \gexec

-- Una nota rechazada se reemplaza una sola vez, y su reemplazo no lleva dinero.
prepare reemplazar(bigint, text) as
  insert into comprobantes (venta_id, ambiente, tipo, serie, numero, cliente_tipo_documento, cliente_documento, cliente_nombre, referencia_id,
                            motivo_nc, op_gravada, op_exonerada, op_inafecta, igv, total, reemplaza_id, devolucion_medio)
  select venta_id, ambiente, tipo, serie, $1, cliente_tipo_documento, cliente_documento, cliente_nombre, referencia_id,
         motivo_nc, 0, 0, 0, 0, 0, id, $2 from comprobantes where serie = 'FC01' and numero = 1;
select pg_temp.debe_fallar($q$execute reemplazar(2, 'efectivo')$q$, 'reemplazo que vuelve a devolver dinero');
execute reemplazar(2, null);
select pg_temp.debe_fallar($q$execute reemplazar(3, null)$q$, 'reemplazar dos veces la misma nota');

update comprobantes set pdf_path = 'beta/F001-1.pdf' where serie = 'F001';
select pg_temp.afirmar((select pdf_path from comprobantes where serie = 'F001') is not null, 'se guarda la ruta del PDF');
select pg_temp.debe_fallar($q$update comprobantes set estado_sunat = 'baja' where serie = 'F001'$q$, 'baja sin comunicación');
insert into comunicaciones_baja (ambiente, fecha_generacion, correlativo) values ('beta', current_date, 1);
select pg_temp.debe_fallar($q$update comprobantes set baja_id = (select id from comunicaciones_baja), baja_motivo = 'error' where serie = 'B001' and numero = 2$q$, 'comunicación de baja de una boleta');
select pg_temp.debe_fallar($q$update comprobantes set baja_id = (select id from comunicaciones_baja) where serie = 'F001'$q$, 'baja sin motivo');
update comprobantes set baja_id = (select id from comunicaciones_baja), baja_motivo = 'error en el RUC', estado_sunat = 'baja' where serie = 'F001';
execute emitir('01', 'F001', 2, '6', '20000001016', null);
select pg_temp.afirmar((select count(*) from comprobantes where serie = 'F001') = 2, 'tras la baja se emite con número nuevo');

select pg_temp.afirmar(not exists (select 1 from pg_tables where schemaname = 'progreso' and not rowsecurity), 'RLS activo en todas las tablas');
rollback;
