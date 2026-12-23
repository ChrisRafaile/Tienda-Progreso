# Esquema de datos (propuesta pendiente de aprobación)

Nada de esto se ha aplicado a Supabase. El SQL está en [`database/schema.sql`](database/schema.sql),
los buckets en [`database/storage.sql`](database/storage.sql) y las comprobaciones en
[`database/pruebas.sql`](database/pruebas.sql) (ejecutadas sobre PostgreSQL 16).

Al aprobarse se traduce a migraciones de Laravel, que pasan a ser la fuente de verdad.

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
  repuestos ||--o{ movimientos_stock : kardex
```

Además: `usuarios`, `configuracion_empresa`, `categorias`, `claves_idempotencia` y `auditoria`.
La tabla de tokens de sesión la crea Sanctum al implementar el acceso.

## Lo que garantiza la base, no la aplicación

| Regla | Mecanismo |
|---|---|
| El stock solo cambia a través del kardex y nunca queda negativo | disparadores + `CHECK` |
| El kardex y la auditoría no se editan, borran ni vacían | disparadores |
| No entran ventas ni movimientos a una caja cerrada; una sola caja abierta | disparador + índice único parcial |
| Los totales cuadran (bases + IGV = total) | `CHECK` |
| Correlativo sin duplicados; un comprobante vigente por venta | índices únicos |
| Factura solo a RUC, con serie `F`; boleta con serie `B` | `CHECK` |
| La Data API de Supabase no ve las tablas | esquema `progreso` + RLS sin políticas |

Quedan a cargo de la aplicación (con tests): suma de pagos = total de la venta, costo promedio,
cálculo del IGV y que la devolución no supere lo vendido.

## Buckets

| Bucket | Acceso | Contenido |
|---|---|---|
| `repuestos-media` | lectura pública | fotos (webp/jpeg/png, máx. 2 MB) |
| `sunat-comprobantes` | privado, URL firmada | XML, CDR y PDF |

## Decisiones que necesitan tu aprobación

| # | Propuesta | Si es distinto |
|---|---|---|
| 1 | Una sola caja abierta a la vez | una caja por vendedor o por mostrador |
| 2 | Cantidades con 3 decimales (aceite por litro, manguera por metro) | solo enteros |
| 3 | No se puede vender sin stock registrado; exige un conteo inicial | permitir negativo con alerta |
| 4 | Precios de venta con IGV incluido; costos de compra sin IGV | precios sin IGV |
| 5 | Costo por promedio ponderado | último costo |
| 6 | Compras en soles o dólares con tipo de cambio | solo soles |
| 7 | Boletas enviadas una por una a SUNAT | resumen diario |
| 8 | Un rol por usuario | permisos combinables |

Dos datos del negocio que no puedo suponer:

- **Régimen tributario.** En el Nuevo RUS no se emiten facturas y el IGV no se desglosa;
  el esquema asume un régimen con IGV (RER, MYPE o General).
- **Stock inicial.** ¿Existe un Excel o sistema anterior desde el que importar el catálogo?
