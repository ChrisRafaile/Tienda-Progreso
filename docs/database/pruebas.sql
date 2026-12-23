-- Comprueba las reglas del esquema propuesto. Todo se deshace al final.
--   psql -v ON_ERROR_STOP=1 -f schema.sql -f pruebas.sql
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
select pg_temp.debe_fallar($q$insert into comprobantes (venta_id,ambiente,tipo,serie,numero,cliente_tipo_documento,cliente_nombre,op_gravada,op_exonerada,op_inafecta,igv,total) values ((select id from ventas),'beta','01','F001',1,'1','X',21.19,0,0,3.81,25)$q$, 'factura a un DNI');
select pg_temp.debe_fallar($q$insert into clientes (tipo_documento, nombre) values ('6', 'Sin RUC')$q$, 'cliente RUC sin número');

select pg_temp.afirmar(not exists (select 1 from pg_tables where schemaname = 'progreso' and not rowsecurity), 'RLS activo en todas las tablas');
rollback;
