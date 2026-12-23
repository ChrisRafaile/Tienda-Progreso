# Progreso · guía de trabajo

Administración y caja de **una** tienda de repuestos automotrices en Lima. Sin taller, mano de
obra, instalaciones, multi-sucursal ni venta en línea. Idioma del producto y del dominio: español.

Leer antes de tocar: `docs/arquitectura.md`, `docs/design-system.md`, `docs/database-schema.md`.

**Estado:** el esquema es una propuesta. No implementar pantallas completas ni aplicar SQL a
Supabase hasta que esté aprobado.

## Comandos

```bash
# apps/web-admin
pnpm install && pnpm dev
pnpm typecheck && pnpm lint && pnpm test && pnpm build

# apps/api  (PHP 8.3+, ext-soap, ext-pdo_pgsql)
composer install && cp .env.example .env && php artisan key:generate
composer lint && composer test

# esquema propuesto, en una base PostgreSQL desechable
psql -v ON_ERROR_STOP=1 -f docs/database/schema.sql -f docs/database/pruebas.sql
```

## Código

- KISS y DRY. Sin abstracciones para un solo uso ni código "por si acaso".
- Función: 20–45 líneas. Componente: 100–200 como máximo; después, hook o subcomponente.
- TypeScript estricto. PHP con Pint.
- Controladores delgados: validar en `FormRequest`, ejecutar en `Actions/<Dominio>`.
- Código por dominio (`features/<dominio>`), no por tipo de archivo.
- Tests obligatorios para stock, precios, IGV, correlativos e idempotencia.

## Invariantes

- Stock: solo insertando en `movimientos_stock`.
- Dinero: `numeric` y céntimos, nunca `float`.
- Fechas: `timestamptz` en UTC; `America/Lima` solo para mostrar y cortar el día.
- Escrituras de dinero o stock: transacción e `Idempotency-Key`.
- Color: solo tokens de `tokens.css`.

## Repositorio público

Nunca versionar `.env`, `service_role`, Clave SOL, certificados (`.pfx`, `.p12`, `.pem`),
tokens de APIs de RUC/DNI, volcados, XML o CDR reales ni datos de clientes, proveedores o
personas. Los datos fiscales de la tienda se cargan en la base. En tests, datos ficticios.

## Skills

Fijadas en `skills-lock.json` (no se versiona su código). En un entorno nuevo:

```bash
npx skills@1.12.2 experimental_install
```

`impeccable` y `ui-ux-pro-max` para interfaz, `find-skills` para buscar otras. Antes de
ejecutar los scripts de una skill, revisarlos: `impeccable` descarga un binario al usarlos.

## Entrega

Ramas cortas y PR pequeños contra `main`, con la plantilla. `botica-san-juan` es solo consulta.
