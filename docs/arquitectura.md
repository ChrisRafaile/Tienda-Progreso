# Arquitectura

Sistema administrativo y de caja para **una** tienda física de repuestos en San Juan de
Miraflores (Lima). Fuera de alcance: taller, mano de obra, instalaciones, multi-sucursal y
venta en línea.

```mermaid
flowchart LR
  W["apps/web-admin<br/>React PWA · Vercel"] -->|HTTPS + token| A["apps/api<br/>Laravel · Render"]
  A --> DB[("Supabase PostgreSQL<br/>esquema progreso")]
  A --> S[("Supabase Storage")]
  A -->|Greenter · SOAP| SU["SUNAT"]
  BS["Better Stack"] -->|GET /api/vivo| A
  W & A -.-> SE["Sentry"]
```

El navegador **no** habla con Supabase: toda regla de negocio y permiso vive en la API.

## Organización

| Ruta | Criterio |
|---|---|
| `apps/api/app/Actions/<Dominio>/` | un caso de uso por clase; aquí va la transacción |
| `apps/api/app/Http/` | controladores delgados y `FormRequest` |
| `apps/web-admin/src/features/<dominio>/` | pantallas, hooks y llamadas de un módulo |
| `apps/web-admin/src/shared/` | componentes y utilidades usados por dos o más módulos |

Dominios: `acceso`, `catalogo`, `compras`, `inventario`, `caja`, `facturacion`, `reportes`.
Las carpetas se crean con su primer archivo.

## Decisiones (ADR)

Estado: aprobadas.

### ADR-01 · Monorepo sin orquestador
Dos aplicaciones con su propio lockfile y CI. Turborepo o Nx no aportan con un solo paquete JS.

### ADR-02 · Greenter dentro de la API
`greenter/lite` en `apps/api`, no un microservicio aparte como en la referencia: un solo
despliegue para una sola tienda. El certificado y la Clave SOL llegan como secretos del
hosting. *Coste:* la API custodia el certificado. *Revisar si:* otro sistema debe emitir.

### ADR-03 · Sesiones con Laravel Sanctum
Los usuarios viven en `progreso.usuarios`. Supabase se usa como base y almacenamiento, no
como proveedor de identidad.

Solo tokens en la cabecera `Authorization`, sin cookies ni sesiones. Duran 16 horas (un día de
tienda), contadas desde que se ingresa: no se cortan a medianoche ni se renuevan con el uso.
Se revocan al salir, al cambiar la contraseña o al dar de baja al usuario. Se admiten
cinco intentos de ingreso por minuto por usuario e IP, los correctos incluidos. No hay contraseñas por defecto: el primer
administrador se crea con `php artisan usuario:crear`. Siempre queda al menos un admin activo.

El permiso lo decide la API (`rol:…` en las rutas); la web solo oculta lo que no toca.

| Módulo | admin | almacenero | vendedor | contador |
|---|---|---|---|---|
| Ventas y caja | sí | | sí | |
| Catálogo | sí | sí | solo ver | solo ver |
| Compras e inventario | sí | sí | | |
| Comprobantes | sí | | sí | sí |
| Reportes | sí | | | sí |
| Usuarios | sí | | | |

En el catálogo, además: **solo el admin pone o cambia el precio de venta** (un repuesto que
crea el almacenero queda en 0, «sin precio», y la venta no debe aceptarlo) y **el vendedor no
ve el costo**. Cada módulo aplica su fila al construirse.

Las equivalencias son solo directas: si A equivale a B y B a C, no se asume A con C.

### ADR-04 · Esquema privado y pooler
Tablas en `progreso`, invisible para la Data API. Migraciones por Session Pooler (5432);
producción por Transaction Pooler (6543) con `DB_DISABLE_PREPARES=true`.

### ADR-05 · UTC en la base, Lima en pantalla
Columnas `timestamptz` en UTC. `config('negocio.zona_horaria')` se usa para mostrar y para
cortar el día de caja. No depende del `SET timezone`, que un pooler transaccional no conserva.

### ADR-06 · Dinero sin coma flotante
`numeric` en la base y decimales exactos en PHP (`brick/math`), nunca `float`. El IGV se extrae del precio:
`base = total / 1.18`, `igv = total − base`.

### ADR-07 · Idempotencia obligatoria
Ventas, pagos, compras, ajustes y emisión exigen `Idempotency-Key`. Sin cabecera: `400`.

Lo hace el middleware `idempotente`: la clave se guarda en la misma transacción que la escritura,
por usuario y ruta, durante 24 horas. Repetirla devuelve la respuesta guardada; con otros datos,
`422`. Un envío rechazado no gasta la clave. La web usa una clave por formulario.

### ADR-08 · Envío a SUNAT fuera de la venta
La venta y su correlativo se confirman en una transacción corta; firmar y enviar es un
trabajo en cola con reintentos. Si SUNAT no responde, se sigue vendiendo.

### ADR-09 · PWA ahora, Tauri después
Fase 1: PWA que precachea solo la interfaz. Fase 2: Tauri 2.0 + SQLite. Para no cerrar la
puerta, el frontend accede a los datos a través de un módulo por dominio, nunca con `fetch`
suelto en componentes.

### ADR-10 · Vite, no Vite+
Vite 8 cubre lo necesario. Vite+ se evaluará en una rama aparte si unificar lint y tests
compensa el cambio.

### ADR-11 · TypeScript 6.0
`typescript-eslint` aún no admite TypeScript 7. Subir cuando lo haga.

## Disponibilidad

`GET /api/vivo` responde `200` si la API y la base contestan, `503` si no. Better Stack lo
vigila de **07:00 a 23:00 America/Lima**; fuera de esa ventana no alerta. En el plan gratuito
de Render el servicio se duerme: el monitor debe tolerar el primer arranque o usarse un plan
sin suspensión en horario de tienda.

## Alineación con `docs/domain`

Las listas de `docs/domain/` guían la facturación y el despliegue. Donde difieren de lo ya
construido, manda esto:

| En `docs/domain` | En el proyecto |
|---|---|
| `PDO::ATTR_EMULATE_PREPARES` | `DB_DISABLE_PREPARES=true` (`config/database.php`) |
| `npm run build` | `pnpm build` |
| `SUNAT_MODE`, `SUNAT_SOL_USER`, `SUNAT_SOL_PASS`, `SUNAT_CERT_BASE64` | nombres de `apps/api/.env.example`; se cierran al implementar |
| Estados `ACCEPTED`, `OBSERVED`, `REJECTED` | `aceptado`, `observado`, `rechazado` |
| Resumen diario | fuera del MVP: boletas una por una, se anulan con nota de crédito |
| Comunicación de baja | el esquema ya la admite para facturas; el envío aún no está implementado |

Al implementar la facturación: leer las notas del CDR además del código, confirmar en la norma
vigente los plazos de envío y el umbral para identificar al comprador.

## Pendiente de fases posteriores

Sentry, `render.yaml`, respaldo de la base y representación impresa del comprobante.

**Módulo de Ventas:** rechazar la venta de un repuesto con precio 0 («sin precio»).

**Mejora menor del catálogo:** poder corregir cómo se escribió una marca o un modelo de vehículo
(mayúsculas y minúsculas). Hoy queda la primera forma y no hay pantalla para cambiarla.

**Mejora menor de compras:** si falta crear un proveedor o un repuesto a media factura, avisar de
los cambios sin guardar (o guardar el borrador solo). Hoy, al salir del formulario se pierde lo
no guardado.

**Antes de producción:** cabeceras CSP estrictas (y el resto de cabeceras de seguridad) en
`apps/web-admin/vercel.json`. El token vive en el navegador, así que la CSP es su defensa
frente a código inyectado.
