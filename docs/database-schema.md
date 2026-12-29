# Esquema de datos

Aprobado (decisiones 1 a 8, abajo). Todavía no se ha aplicado nada a Supabase. El SQL está en [`esquema.sql`](../apps/api/database/sql/esquema.sql),
los buckets en [`database/storage.sql`](database/storage.sql) y las comprobaciones en
[`database/pruebas.sql`](database/pruebas.sql) (ejecutadas sobre PostgreSQL 16).

Lo aplica la migración `crear_esquema`; los cambios posteriores van en migraciones nuevas.

## Mapa

```mermaid
erDiagram
  marcas ||--o{ repuestos : agrupa
  repuestos ||--o{ repuesto_codigos : "OEM / parte / barras"
  repuestos ||--o{ compatibilidades : ""
  vehiculos ||--o{ compatibilidades : ""
  repuestos ||--o{ equivalencias : ""
  proveedores ||--o{ compras : ""
  compras ||--|{ compra_detalles : ""
  sesiones_caja ||--o{ ventas : ""
  sesiones_caja ||--o{ movimientos_caja : ""
  clientes |o--o{ ventas : ""
  ventas ||--|{ venta_detalles : ""
  ventas ||--|{ venta_pagos : ""
  ventas ||--o{ comprobantes : ""
  series_comprobante ||--o{ comprobantes : numera
  comprobantes ||--o{ nota_credito_detalles : ""
  comunicaciones_baja |o--o{ comprobantes : "baja (RA)"
  repuestos ||--o{ movimientos_stock : kardex
```

Además: `usuarios`, `configuracion_empresa`, `categorias`, `claves_idempotencia`, `auditoria` y
`personal_access_tokens` (sesiones, con su propia migración).
La tabla de tokens de sesión la crea Sanctum al implementar el acceso.

## Lo que garantiza la base, no la aplicación

| Regla | Mecanismo |
|---|---|
| El stock solo cambia a través del kardex y nunca queda negativo | disparadores + `CHECK` |
| Un ingreso rápido se anula o se regulariza entero, y una sola vez | disparadores + índice único |
| El kardex y la auditoría no se editan, borran ni vacían | disparadores |
| No entran ventas ni movimientos a una caja cerrada; una sola caja abierta | disparador + índice único parcial |
| Los totales cuadran (bases + IGV = total) | `CHECK` |
| Correlativo sin duplicados; un comprobante vigente por venta | índices únicos |
| Factura solo a RUC, con serie `F`; boleta con serie `B`; notas de crédito `FC` o `BC` | `CHECK` |
| Cada nota de crédito corrige un comprobante de su mismo tipo | disparador |
| DNI de 8 dígitos y RUC de 11 en clientes y comprobantes (módulo 11 en la API) | `CHECK` |
| Solo las facturas y sus notas se dan de baja por RA, con motivo | `CHECK` |
| La Data API de Supabase no ve las tablas | esquema `progreso` + RLS sin políticas |

Quedan a cargo de la aplicación (con tests): suma de pagos = total de la venta, costo promedio,
cálculo del IGV y que la devolución no supere lo vendido.

## Buckets

| Bucket | Acceso | Contenido |
|---|---|---|
| `repuestos-media` | lectura pública | fotos (webp/jpeg/png, máx. 2 MB) |
| `sunat-comprobantes` | privado, lo sirve la API | XML, CDR y PDF (máx. 2 MB) |

Hasta que pasan al bucket, el XML y la constancia viven en `comprobantes.xml_firmado` y `cdr_zip`
(pesan pocos KB). `proximo_intento_en` marca cuándo toca reenviar a SUNAT, y la función
`progreso.hay_comprobantes_por_atender()` le dice al Cron si vale la pena llamar a la API.

Una nota de crédito apunta a su boleta o factura (`referencia_id`) y detalla lo devuelto en
`nota_credito_detalles`. La que se emite en lugar de una rechazada apunta a ella con `reemplaza_id`
(única) y no lleva detalle, medio ni caja: valen los de la primera. Guarda además `motivo_texto`, `devolucion_medio` y `devolucion_caja_id`, la
caja donde se anotó lo devuelto (nulos si anuló la venta).

## Decisiones aprobadas

| # | Decisión |
|---|---|
| 1 | Una sola caja abierta a la vez |
| 2 | Cantidades con 3 decimales (aceite por litro, manguera por metro) |
| 3 | No se vende sin stock registrado; el admin tiene un ingreso rápido con motivo (abajo) |
| 4 | Precios de venta con IGV incluido; costos de compra sin IGV |
| 5 | Costo por promedio ponderado |
| 6 | Compras en soles o dólares con tipo de cambio |
| 7 | Boletas enviadas una por una a SUNAT |
| 8 | Un rol por usuario |

## Ingreso rápido (decisión 3)

Para mercadería que acaba de llegar y aún no está cargada, sin salir de la venta:

1. Solo el admin, con cantidad y motivo. Es un movimiento `ingreso_rapido` y el stock sube al instante.
2. Queda en la lista de ingresos por regularizar.
3. Al registrar la factura de compra, en la misma transacción entra la `compra` y una
   `regularizacion` descuenta el ingreso provisional. Así no se cuenta dos veces.

La base exige que la regularización anule un ingreso rápido completo del mismo repuesto, una sola
vez. Si la factura trae menos de lo ya vendido, primero se corrige con un `ajuste` con motivo.
Mientras no tenga factura, el admin puede anularlo con un motivo: un movimiento
`anulacion_ingreso` descuenta el ingreso completo, salvo que el stock quede negativo, y queda en
la auditoría. Un ingreso se anula o se factura, una sola vez.

## Compras (decisiones aprobadas)

1. Con boleta u otro documento no hay crédito fiscal: el costo es lo pagado, con IGV incluido, y
   el IGV de la compra es 0. Con factura, el costo va sin IGV.
2. Quien registra elige si los precios del documento incluyen IGV; la cuenta la hace el sistema.
3. Si el total calculado difiere del impreso en S/ 0.10 o menos, se guarda el impreso.
4. En dólares, el tipo de cambio (venta SUNAT del día de emisión) se escribe a mano.
5. Una compra registrada no se edita: se anula y se vuelve a registrar. Si el stock quedaría
   negativo, no se puede anular.

### Cómo se registra

- Una compra nace como `borrador`: guarda las cuentas, no toca stock ni costos, y se puede corregir
  o borrar. Para corregirla tal como se escribió, `precios_con_igv` y `precio_unitario` guardan lo
  digitado; `costo_unitario` va sin el IGV que da crédito, en la moneda del documento.
- Al registrarla entra un movimiento `compra` por línea, con el costo en soles.
- Si sus repuestos tienen ingresos rápidos pendientes, hay que decidir uno por uno si esta compra
  los cubre. Sin esa respuesta no se registra.
- El promedio pondera solo las unidades con costo: las provisionales no pesan, se cubran o no.
- Anular exige motivo y es solo del admin. Los movimientos contrarios devuelven el stock, el
  ingreso rápido que cubría vuelve a quedar pendiente y el documento se puede cargar de nuevo.
- Si nada entró después, el costo promedio vuelve al que había (`costo_promedio_previo`). Si entró
  otra compra, se quita solo la parte de la anulada.
- Cada línea avisa si el repuesto no tiene precio de venta, o si ese precio (con IGV) no llega al
  costo de la línea en soles más el 18 %.

Fuera de este módulo: pagos a proveedores, consulta automática de RUC (con facturación) y conteo
inicial (con inventario).

## Inventario (decisiones aprobadas)

- Cuentan el admin y el almacenero; **ajusta solo el admin**. El kardex y las alertas los ven ambos.
- Las alertas de stock mínimo avisan solo si el mínimo es mayor que 0: repuestos activos con el stock
  en el mínimo o por debajo. Primero lo agotado y lo más lejos de su mínimo. Se ven en su lista, en
  Inicio y en la ficha; el índice `repuestos_criticos` guarda solo esas filas.

### Conteo inicial

- Cada repuesto activo se cuenta una vez (`conteos_iniciales`, que no se edita ni se borra).
  Después, las correcciones son ajustes.
- Al kardex entra `saldo_inicial` por la diferencia entre lo contado y lo que decía el sistema. Si
  no hay diferencia, queda contado sin movimiento.
- El costo es opcional, en soles sin IGV, solo lo anota el admin y nunca pisa el de una compra.
- Los ingresos rápidos pendientes ya están en el anaquel: se cuentan y siguen esperando factura.

### Ajustes

- Solo el admin, con motivo: entrada o salida desde la ficha, también de un repuesto de baja.
- Una salida no puede dejar el stock en negativo. Exigen `Idempotency-Key`.
- No cambian el costo promedio ni se editan: un ajuste equivocado se corrige con otro.

### Kardex

- Lo ven el admin y el almacenero, en la ficha; sin costos.
- Se muestra en el orden en que se movió el stock, para que el saldo de cada línea cuadre.
- Los filtros por fecha cortan el día en `America/Lima`.

**El día del conteo:** registrar primero las facturas de la mercadería que ya está en el anaquel.
Si se registran después, esas unidades entran dos veces.

## Pendiente de confirmar

Mientras no se confirmen, se trabaja con estos supuestos:

- **Régimen tributario:** MYPE Tributario, con IGV, boletas, facturas y notas de crédito. Si
  resultara Nuevo RUS, no se emiten facturas y cambian la emisión y los precios.
- **Stock inicial:** no hay Excel previo. Se carga por conteo físico; la importación CSV/Excel
  queda como opción posterior.

## Caja y ventas (decisiones aprobadas)

1. Abren, venden y cierran la caja el admin y el vendedor. **Anular una venta es solo del admin.**
2. **Arqueo a ciegas:** quien cierra escribe el efectivo contado antes de ver el esperado. Yape, Plin,
   tarjeta y depósito se muestran como totales para cotejar.
3. **Rebajas:** el vendedor hasta 10 % por línea; más, solo el admin.
4. Una venta se anula solo mientras su caja siga abierta. Con comprobante se hace con nota de crédito,
   que anula si devuelve todo con la caja abierta; después, la nota devuelve sin anular.
5. **Redondeo:** si el total en efectivo no se puede pagar con monedas, se redondea a favor del cliente
   y queda como rebaja.
6. Cliente y comprobante llegan con el módulo de facturación. Hasta entonces, una venta no emite nada.

### La caja

- Efectivo esperado = inicial + ventas en efectivo (sin las anuladas) + ingresos − egresos.
- Mientras está abierta, la API no devuelve las ventas en efectivo ni el esperado.
- Los ingresos y egresos no se editan: se corrigen con el movimiento contrario.
- Un egreso mayor que lo que hay no se impide: rechazarlo delataría el esperado. Se ve en el arqueo.
- Cerrar bloquea la sesión, así que espera a las ventas en curso. No se reabre.

### La venta

- El precio lo pone el catálogo. La pantalla envía el que mostró y, si cambió, no se cobra.
- No se vende un repuesto sin precio, dado de baja ni más de lo que hay. Cada repuesto va en una línea.
- El IGV se saca de cada línea (precio con IGV ÷ 1.18) y la cabecera es la suma.
- El redondeo se anota como rebaja de la línea más grande; `ventas.redondeo` dice cuánto fue. No
  cuenta para el 10 % del vendedor.
- `venta_pagos` guarda lo cobrado; el vuelto se informa al cobrar y no se guarda. El efectivo se
  recibe en múltiplos de S/ 0.10.
- Cada línea saca stock con un movimiento `venta`; anular lo devuelve con `anulacion_venta` y el
  costo de cuando se vendió entra al promedio.

**Quién ve las ventas:** el admin, todas. El vendedor, solo las de cajas ya cerradas: si viera las de
la abierta podría sumar el efectivo y el arqueo dejaría de ser a ciegas. La API lo aplica en la lista,
sus totales y el detalle.

