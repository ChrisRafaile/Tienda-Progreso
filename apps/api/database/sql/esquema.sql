-- Esquema inicial. Lo ejecuta la migración crear_esquema, dentro de su transacción.
-- Los cambios posteriores van en migraciones nuevas (con RLS en cada tabla nueva).
--
-- Convenciones: dinero numeric(12,2), costos numeric(12,4), cantidades numeric(12,3),
-- instantes timestamptz (UTC). Los precios de venta INCLUYEN IGV.


create schema if not exists progreso;          -- fuera de `public`: la Data API no lo expone
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
set local search_path = progreso, extensions;

-- ── Acceso ────────────────────────────────────────────────────────────────
create table usuarios (
  id          bigint generated always as identity primary key,
  nombre      text not null,
  usuario     text not null,
  password    text not null,                      -- hash bcrypt/argon2
  rol         text not null check (rol in ('admin', 'almacenero', 'vendedor', 'contador')),
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index usuarios_usuario_unico on usuarios (lower(usuario));

-- Datos del emisor. Se cargan en la base, nunca en el repositorio.
create table configuracion_empresa (
  id               smallint primary key default 1 check (id = 1),
  ruc              text not null check (ruc ~ '^[0-9]{11}$'),
  razon_social     text not null,
  nombre_comercial text not null,
  direccion_fiscal text not null,
  ubigeo           text not null check (ubigeo ~ '^[0-9]{6}$'),
  tasa_igv         numeric(5,4) not null default 0.18 check (tasa_igv between 0 and 1)
);

-- ── Catálogo ──────────────────────────────────────────────────────────────
create table marcas (
  id      bigint generated always as identity primary key,
  nombre  text not null
);
create unique index marcas_nombre_unico on marcas (lower(nombre));

create table categorias (
  id      bigint generated always as identity primary key,
  nombre  text not null
);
create unique index categorias_nombre_unico on categorias (lower(nombre));

create table repuestos (
  id              bigint generated always as identity primary key,
  sku             text not null,
  nombre          text not null,
  descripcion     text,
  marca_id        bigint not null references marcas,
  categoria_id    bigint references categorias,
  unidad_medida   text not null default 'NIU',     -- catálogo SUNAT 03 (NIU, LTR, MTR, SET…)
  ubicacion       text,                            -- anaquel
  precio_venta    numeric(12,2) not null check (precio_venta >= 0),
  costo_promedio  numeric(12,4) not null default 0 check (costo_promedio >= 0),
  stock_actual    numeric(12,3) not null default 0 check (stock_actual >= 0),
  stock_minimo    numeric(12,3) not null default 0 check (stock_minimo >= 0),
  afectacion_igv  text not null default '10' check (afectacion_igv in ('10', '20', '30')),
  imagen_path     text,                            -- bucket repuestos-media
  activo          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index repuestos_sku_unico on repuestos (upper(sku));
create index repuestos_nombre_trgm on repuestos using gin (nombre gin_trgm_ops);
create index repuestos_criticos on repuestos (stock_actual) where activo and stock_actual <= stock_minimo;

-- OEM, número de parte, código de barras. La búsqueda ignora guiones y espacios.
create table repuesto_codigos (
  id                  bigint generated always as identity primary key,
  repuesto_id         bigint not null references repuestos on delete cascade,
  tipo                text not null check (tipo in ('oem', 'parte', 'barras', 'alterno')),
  codigo              text not null,
  codigo_normalizado  text not null generated always as
                      (upper(regexp_replace(codigo, '[^A-Za-z0-9]', '', 'g'))) stored
                      check (codigo_normalizado <> ''),
  unique (repuesto_id, tipo, codigo_normalizado)
);
create index repuesto_codigos_busqueda on repuesto_codigos (codigo_normalizado text_pattern_ops);
create unique index repuesto_codigos_barras_unico on repuesto_codigos (codigo_normalizado) where tipo = 'barras';

create table equivalencias (
  repuesto_a_id  bigint not null references repuestos on delete cascade,
  repuesto_b_id  bigint not null references repuestos on delete cascade,
  primary key (repuesto_a_id, repuesto_b_id),
  check (repuesto_a_id < repuesto_b_id)             -- cada par una sola vez
);

create table vehiculos (
  id          bigint generated always as identity primary key,
  marca       text not null,
  modelo      text not null,
  motor       text not null default '',
  anio_desde  smallint not null check (anio_desde between 1950 and 2100),
  anio_hasta  smallint check (anio_hasta >= anio_desde)   -- null: sigue vigente
);
create unique index vehiculos_unico on vehiculos
  (lower(marca), lower(modelo), lower(motor), anio_desde, coalesce(anio_hasta, 0));

create table compatibilidades (
  repuesto_id  bigint not null references repuestos on delete cascade,
  vehiculo_id  bigint not null references vehiculos on delete cascade,
  nota         text,
  primary key (repuesto_id, vehiculo_id)
);

-- ── Proveedores y compras ─────────────────────────────────────────────────
-- El historial de costos se obtiene de compras + compra_detalles; no se duplica.
create table proveedores (
  id            bigint generated always as identity primary key,
  ruc           text not null unique check (ruc ~ '^[0-9]{11}$'),
  razon_social      text not null,
  nombre_comercial  text,
  direccion         text,
  contacto          text,
  telefono          text,
  correo            text,
  dias_credito      smallint check (dias_credito >= 0),
  dias_entrega      smallint check (dias_entrega >= 0),
  activo        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table compras (
  id              bigint generated always as identity primary key,
  proveedor_id    bigint not null references proveedores,
  tipo_documento  text not null check (tipo_documento in ('01', '03', '00')),  -- factura, boleta, otro
  serie           text not null,
  numero          text not null,
  fecha_emision   date not null,
  moneda          text not null default 'PEN' check (moneda in ('PEN', 'USD')),
  tipo_cambio     numeric(8,4) not null default 1 check (tipo_cambio > 0),
  subtotal        numeric(12,2) not null default 0,
  igv             numeric(12,2) not null default 0,
  total           numeric(12,2) not null default 0,
  estado          text not null default 'borrador' check (estado in ('borrador', 'registrada', 'anulada')),
  usuario_id      bigint not null references usuarios,
  registrada_en   timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (moneda = 'USD' or tipo_cambio = 1),
  check (total = subtotal + igv)
);
create unique index compras_documento_unico on compras (proveedor_id, tipo_documento, upper(serie), numero)
  where estado <> 'anulada';

create table compra_detalles (
  id              bigint generated always as identity primary key,
  compra_id       bigint not null references compras on delete cascade,
  repuesto_id     bigint not null references repuestos,
  cantidad        numeric(12,3) not null check (cantidad > 0),
  costo_unitario  numeric(12,4) not null check (costo_unitario >= 0),  -- sin IGV, en la moneda del documento
  total           numeric(12,2) not null check (total >= 0)
);
create index compra_detalles_compra on compra_detalles (compra_id);
create index compra_detalles_repuesto on compra_detalles (repuesto_id);

-- ── Caja y ventas ─────────────────────────────────────────────────────────
create table clientes (
  id                bigint generated always as identity primary key,
  tipo_documento    text not null check (tipo_documento in ('0', '1', '4', '6', '7')),  -- catálogo SUNAT 06
  numero_documento  text,
  nombre            text not null,
  direccion         text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (tipo_documento <> '1' or (numero_documento is not null and numero_documento ~ '^[0-9]{8}$')),
  check (tipo_documento <> '6' or (numero_documento is not null and numero_documento ~ '^[0-9]{11}$'))
);
create unique index clientes_documento_unico on clientes (tipo_documento, numero_documento)
  where numero_documento is not null;

create table sesiones_caja (
  id              bigint generated always as identity primary key,
  abierta_por     bigint not null references usuarios,
  cerrada_por     bigint references usuarios,
  monto_inicial   numeric(12,2) not null check (monto_inicial >= 0),
  abierta_en      timestamptz not null default now(),
  cerrada_en      timestamptz,
  monto_esperado  numeric(12,2),
  monto_contado   numeric(12,2) check (monto_contado >= 0),
  diferencia      numeric(12,2) generated always as (monto_contado - monto_esperado) stored,
  observacion     text,
  check ((cerrada_en is null) = (cerrada_por is null)),
  check ((cerrada_en is null) = (monto_contado is null)),
  check ((cerrada_en is null) = (monto_esperado is null))
);
-- Una sola caja abierta a la vez (una tienda, un mostrador).
create unique index sesiones_caja_una_abierta on sesiones_caja ((true)) where cerrada_en is null;

-- Solo ingresos y egresos manuales: el efectivo de ventas sale de venta_pagos.
create table movimientos_caja (
  id              bigint generated always as identity primary key,
  sesion_caja_id  bigint not null references sesiones_caja,
  tipo            text not null check (tipo in ('ingreso', 'egreso')),
  monto           numeric(12,2) not null check (monto > 0),
  motivo          text not null check (length(btrim(motivo)) >= 5),
  usuario_id      bigint not null references usuarios,
  created_at      timestamptz not null default now()
);
create index movimientos_caja_sesion on movimientos_caja (sesion_caja_id);

create table ventas (
  id              bigint generated always as identity primary key,
  sesion_caja_id  bigint not null references sesiones_caja,
  cliente_id      bigint references clientes,
  vendedor_id     bigint not null references usuarios,
  op_gravada      numeric(12,2) not null default 0 check (op_gravada >= 0),
  op_exonerada    numeric(12,2) not null default 0 check (op_exonerada >= 0),
  op_inafecta     numeric(12,2) not null default 0 check (op_inafecta >= 0),
  igv             numeric(12,2) not null default 0 check (igv >= 0),
  total           numeric(12,2) not null check (total >= 0),
  estado          text not null default 'completada' check (estado in ('completada', 'anulada')),
  anulada_en      timestamptz,
  anulada_motivo  text,
  created_at      timestamptz not null default now(),
  check (total = op_gravada + op_exonerada + op_inafecta + igv),
  check ((estado = 'anulada') = (anulada_en is not null))
);
create index ventas_fecha on ventas (created_at);
create index ventas_sesion on ventas (sesion_caja_id);

create table venta_detalles (
  id               bigint generated always as identity primary key,
  venta_id         bigint not null references ventas,
  repuesto_id      bigint not null references repuestos,
  descripcion      text not null,                    -- copia: el comprobante no cambia si cambia el catálogo
  cantidad         numeric(12,3) not null check (cantidad > 0),
  precio_unitario  numeric(12,2) not null check (precio_unitario >= 0),  -- con IGV
  descuento        numeric(12,2) not null default 0 check (descuento >= 0),
  afectacion_igv   text not null check (afectacion_igv in ('10', '20', '30')),
  total            numeric(12,2) not null check (total >= 0),
  costo_unitario   numeric(12,4) not null check (costo_unitario >= 0)    -- para el margen
);
create index venta_detalles_venta on venta_detalles (venta_id);
create index venta_detalles_repuesto on venta_detalles (repuesto_id);

-- Pago mixto. `monto` es lo aplicado a la venta (el vuelto no se registra).
create table venta_pagos (
  id          bigint generated always as identity primary key,
  venta_id    bigint not null references ventas,
  medio       text not null check (medio in ('efectivo', 'yape', 'plin', 'tarjeta', 'deposito')),
  monto       numeric(12,2) not null check (monto > 0),
  referencia  text
);
create index venta_pagos_venta on venta_pagos (venta_id);

-- ── Facturación electrónica ───────────────────────────────────────────────
-- El correlativo sale de bloquear esta fila (SELECT … FOR UPDATE) en la misma
-- transacción que inserta el comprobante.
create table series_comprobante (
  ambiente       text not null check (ambiente in ('beta', 'produccion')),
  tipo           text not null check (tipo in ('01', '03', '07')),
  serie          text not null check (serie ~ '^[FB][A-Z0-9]{3}$'),
  ultimo_numero  bigint not null default 0 check (ultimo_numero >= 0),
  primary key (ambiente, tipo, serie),
  check (tipo <> '01' or serie like 'F%'),
  check (tipo <> '03' or serie like 'B%'),
  check (tipo <> '07' or serie like 'FC%' or serie like 'BC%')
);

-- Comunicación de baja (RA) de facturas y sus notas. Se envía y se consulta por ticket.
create table comunicaciones_baja (
  id                bigint generated always as identity primary key,
  ambiente          text not null check (ambiente in ('beta', 'produccion')),
  fecha_generacion  date not null,
  correlativo       integer not null check (correlativo between 1 and 99999),
  ticket            text,
  estado_sunat      text not null default 'pendiente'
                    check (estado_sunat in ('pendiente', 'enviado', 'aceptado', 'rechazado')),
  cdr_codigo        text,
  cdr_descripcion   text,
  xml_path          text,
  cdr_path          text,
  created_at        timestamptz not null default now(),
  unique (ambiente, fecha_generacion, correlativo),
  unique (id, ambiente)
);

create table comprobantes (
  id                      bigint generated always as identity primary key,
  venta_id                bigint not null references ventas,
  ambiente                text not null,
  tipo                    text not null,
  serie                   text not null,
  numero                  bigint not null check (numero > 0),
  referencia_id           bigint references comprobantes,   -- la boleta/factura que corrige una NC
  motivo_nc               text,                             -- catálogo SUNAT 09
  emitido_en              timestamptz not null default now(),
  cliente_tipo_documento  text not null check (cliente_tipo_documento in ('0', '1', '4', '6', '7')),
  cliente_documento       text,
  cliente_nombre          text not null,
  cliente_direccion       text,
  op_gravada              numeric(12,2) not null,
  op_exonerada            numeric(12,2) not null,
  op_inafecta             numeric(12,2) not null,
  igv                     numeric(12,2) not null,
  total                   numeric(12,2) not null,
  estado_sunat            text not null default 'pendiente'
                          check (estado_sunat in ('pendiente', 'enviado', 'aceptado', 'observado', 'rechazado', 'baja')),
  cdr_codigo              text,
  cdr_descripcion         text,
  hash_firma              text,
  xml_path                text,                             -- bucket sunat-comprobantes
  cdr_path                text,
  pdf_path                text,
  baja_id                 bigint references comunicaciones_baja,
  baja_motivo             text,
  intentos                integer not null default 0,
  enviado_en              timestamptz,
  respondido_en           timestamptz,
  foreign key (ambiente, tipo, serie) references series_comprobante,
  unique (ambiente, tipo, serie, numero),
  check ((tipo = '07') = (referencia_id is not null)),
  check ((tipo = '07') = (motivo_nc is not null)),
  check (tipo <> '01' or cliente_tipo_documento = '6'),
  -- Solo formato; el dígito verificador (módulo 11) lo valida la API.
  check (cliente_tipo_documento <> '1' or (cliente_documento is not null and cliente_documento ~ '^[0-9]{8}$')),
  check (cliente_tipo_documento <> '6' or (cliente_documento is not null and cliente_documento ~ '^[0-9]{11}$')),
  foreign key (baja_id, ambiente) references comunicaciones_baja (id, ambiente),
  check ((baja_id is null) = (baja_motivo is null)),
  check (baja_id is null or serie like 'F%'),                -- las boletas no van por RA
  check (estado_sunat <> 'baja' or baja_id is not null),
  check (total = op_gravada + op_exonerada + op_inafecta + igv)
);
-- Un comprobante vigente por venta; uno rechazado o dado de baja permite emitir otro.
create unique index comprobantes_uno_por_venta on comprobantes (venta_id, ambiente)
  where tipo in ('01', '03') and estado_sunat not in ('rechazado', 'baja');
create index comprobantes_pendientes on comprobantes (emitido_en) where estado_sunat in ('pendiente', 'enviado');
create index comprobantes_venta on comprobantes (venta_id);

create table nota_credito_detalles (
  comprobante_id    bigint not null references comprobantes,
  venta_detalle_id  bigint not null references venta_detalles,
  cantidad          numeric(12,3) not null check (cantidad > 0),
  total             numeric(12,2) not null check (total >= 0),
  primary key (comprobante_id, venta_detalle_id)
);

-- ── Kardex ────────────────────────────────────────────────────────────────
create table movimientos_stock (
  id                 bigint generated always as identity primary key,
  repuesto_id        bigint not null references repuestos,
  tipo               text not null check (tipo in ('saldo_inicial', 'compra', 'venta', 'ajuste',
                                                   'devolucion', 'anulacion_compra', 'anulacion_venta',
                                                   'ingreso_rapido', 'regularizacion')),
  cantidad           numeric(12,3) not null check (cantidad <> 0),   -- positivo entra, negativo sale
  stock_resultante   numeric(12,3) not null,                         -- lo calcula el disparador
  costo_unitario     numeric(12,4),
  motivo             text,
  compra_detalle_id  bigint references compra_detalles,
  venta_detalle_id   bigint references venta_detalles,
  comprobante_id     bigint references comprobantes,
  regulariza_id      bigint unique references movimientos_stock,   -- el ingreso rápido que ya tiene factura
  usuario_id         bigint not null references usuarios,
  created_at         timestamptz not null default now(),
  check (tipo <> 'ajuste' or (motivo is not null and length(btrim(motivo)) >= 5)),
  check (tipo not in ('compra', 'anulacion_compra') or compra_detalle_id is not null),
  check (tipo not in ('venta', 'anulacion_venta') or venta_detalle_id is not null),
  check (tipo <> 'devolucion' or (venta_detalle_id is not null and comprobante_id is not null)),
  check (tipo not in ('compra', 'devolucion', 'anulacion_venta') or cantidad > 0),
  check (tipo not in ('venta', 'anulacion_compra') or cantidad < 0),
  check (tipo <> 'ingreso_rapido' or (cantidad > 0 and motivo is not null and length(btrim(motivo)) >= 5)),
  check ((tipo = 'regularizacion') = (regulariza_id is not null)),
  check (tipo <> 'regularizacion' or compra_detalle_id is not null)
);
create index movimientos_stock_repuesto on movimientos_stock (repuesto_id, id desc);

-- ── Transversal ───────────────────────────────────────────────────────────
create table claves_idempotencia (
  usuario_id        bigint not null references usuarios,
  alcance           text not null,                  -- método + ruta
  clave             text not null check (length(clave) between 8 and 120),
  huella            text not null,                  -- sha256 del cuerpo
  codigo_respuesta  smallint,                       -- null: en curso
  cuerpo_respuesta  jsonb,
  expira_en         timestamptz not null,
  primary key (usuario_id, alcance, clave)
);
create index claves_idempotencia_expira on claves_idempotencia (expira_en);

create table auditoria (
  id          bigint generated always as identity primary key,
  usuario_id  bigint references usuarios,
  accion      text not null,
  entidad     text not null,
  entidad_id  bigint,
  datos       jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

-- ── Reglas que la base garantiza ──────────────────────────────────────────
-- El stock solo se mueve insertando en el kardex. El UPDATE bloquea la fila del
-- repuesto (dos ventas simultáneas se encolan) y el CHECK impide el negativo.
create or replace function aplicar_movimiento_stock() returns trigger
language plpgsql set search_path = progreso as $$
begin
  update repuestos
     set stock_actual = stock_actual + new.cantidad, updated_at = now()
   where id = new.repuesto_id
  returning stock_actual into new.stock_resultante;
  return new;
end $$;

create trigger movimientos_stock_aplica before insert on movimientos_stock
  for each row execute function aplicar_movimiento_stock();

-- El ingreso rápido es mercadería sin factura cargada. Al registrar la compra entra la
-- cantidad facturada y se descuenta el ingreso provisional, para no contarla dos veces.
create or replace function validar_regularizacion() returns trigger
language plpgsql set search_path = progreso as $$
begin
  perform 1 from movimientos_stock m join compra_detalles d on d.id = new.compra_detalle_id
   where m.id = new.regulariza_id and m.tipo = 'ingreso_rapido' and m.cantidad = -new.cantidad
     and m.repuesto_id = new.repuesto_id and d.repuesto_id = new.repuesto_id;
  if not found then
    raise exception 'La regularización debe anular un ingreso rápido completo del mismo repuesto';
  end if;
  return new;
end $$;

create trigger movimientos_stock_regulariza before insert on movimientos_stock
  for each row when (new.tipo = 'regularizacion') execute function validar_regularizacion();

-- Una nota FC corrige una factura y una BC una boleta, del mismo ambiente.
create or replace function validar_nota_credito() returns trigger
language plpgsql set search_path = progreso as $$
begin
  perform 1 from comprobantes r
   where r.id = new.referencia_id and r.tipo in ('01', '03')
     and r.ambiente = new.ambiente and left(r.serie, 1) = left(new.serie, 1);
  if not found then
    raise exception 'La nota de crédito % debe corregir un comprobante de su mismo tipo', new.serie;
  end if;
  return new;
end $$;

create trigger comprobantes_nota_credito before insert or update of referencia_id, serie on comprobantes
  for each row when (new.tipo = '07') execute function validar_nota_credito();

create or replace function prohibir_cambios() returns trigger language plpgsql as $$
begin
  raise exception 'La tabla % solo admite inserciones', tg_table_name;
end $$;

create trigger movimientos_stock_inmutable before update or delete on movimientos_stock
  for each row execute function prohibir_cambios();
create trigger auditoria_inmutable before update or delete on auditoria
  for each row execute function prohibir_cambios();
-- TRUNCATE no dispara los disparadores por fila.
create trigger movimientos_stock_sin_vaciar before truncate on movimientos_stock
  for each statement execute function prohibir_cambios();
create trigger auditoria_sin_vaciar before truncate on auditoria
  for each statement execute function prohibir_cambios();

-- stock_actual solo lo escribe el disparador del kardex (profundidad > 1).
create or replace function proteger_stock() returns trigger language plpgsql as $$
begin
  if pg_trigger_depth() = 1 then
    raise exception 'El stock se mueve desde el kardex, no escribiendo en repuestos';
  end if;
  return new;
end $$;

create trigger repuestos_stock_alta before insert on repuestos
  for each row when (new.stock_actual <> 0) execute function proteger_stock();
create trigger repuestos_stock_cambio before update of stock_actual on repuestos
  for each row when (new.stock_actual is distinct from old.stock_actual) execute function proteger_stock();

-- Nada entra en una caja cerrada. El FOR SHARE hace que venta y cierre se esperen.
create or replace function exigir_caja_abierta() returns trigger
language plpgsql set search_path = progreso as $$
begin
  perform 1 from sesiones_caja where id = new.sesion_caja_id and cerrada_en is null for share;
  if not found then
    raise exception 'La caja % no está abierta', new.sesion_caja_id;
  end if;
  return new;
end $$;

create trigger ventas_caja_abierta before insert or update of sesion_caja_id on ventas
  for each row execute function exigir_caja_abierta();
create trigger movimientos_caja_abierta before insert or update on movimientos_caja
  for each row execute function exigir_caja_abierta();

-- ── Cierre de acceso ──────────────────────────────────────────────────────
-- Solo la API (dueña de las tablas) entra. RLS sin políticas como segunda barrera.
do $$
declare t record; r text;
begin
  for t in select tablename from pg_tables where schemaname = 'progreso' loop
    execute format('alter table progreso.%I enable row level security', t.tablename);
  end loop;
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on schema progreso from %I', r);
      execute format('revoke all on all tables in schema progreso from %I', r);
    end if;
  end loop;
end $$;

