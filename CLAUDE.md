# Progreso · guía de trabajo

Administración y caja de **una** tienda de repuestos automotrices en Lima. Sin taller, mano de
obra, instalaciones, multi-sucursal ni venta en línea. Idioma del producto y del dominio: español.

Leer antes de tocar: `docs/arquitectura.md`, `docs/design-system.md`, `docs/database-schema.md`.

**Estado:** esquema aprobado (`docs/database-schema.md`). Aplicar SQL a Supabase solo cuando el
usuario lo pida.

## Comandos

```bash
# apps/web-admin
pnpm install && pnpm dev
pnpm typecheck && pnpm lint && pnpm test && pnpm build

# apps/api  (PHP 8.3+, ext-soap, ext-pdo_pgsql)
composer install && cp .env.example .env && php artisan key:generate
composer lint && composer test

# las pruebas BORRAN su base: PostgreSQL local, base progreso_test (ver apps/api/README.md)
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

## Listados (todo módulo, actual y futuro)

Nunca traer una tabla completa. Detalle y excepciones en `docs/arquitectura.md`.

- **API:** `?page=` y `?per_page=` (tope 100) con `App\Support\Pagina`; filtros relevantes en el
  servidor.
- **Base:** un índice para cada filtro y orden usado; sin N+1 (`tests/Feature/ListadosTest.php`, y
  cada listado nuevo se agrega ahí); `explain analyze` con volumen en lo que crece rápido.
- **Web:** espera al escribir en filtros de texto, descartar respuestas viejas (`useConsulta`) y no
  volver a pedir lo que ya está en pantalla.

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
