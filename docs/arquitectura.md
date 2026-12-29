# Arquitectura

Sistema administrativo y de caja para **una** tienda física de repuestos en San Juan de
Miraflores (Lima). Fuera de alcance: taller, mano de obra, instalaciones, multi-sucursal y
venta en línea.

```mermaid
flowchart LR
  W["apps/web-admin<br/>React PWA · Netlify"] -->|HTTPS + token| A["apps/api<br/>Laravel · contenedor"]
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
| Comprobantes | sí | | imprime al cobrar | sí |
| Clientes (registrar y editar) | sí | | sí | solo ver |
| Tienda (emisor y series) | sí | | | |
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
La venta, su correlativo y el XML firmado se confirman en una transacción corta; enviar va
después y se reintenta. La cola es la propia tabla `comprobantes`. Si SUNAT no responde, se sigue
vendiendo.

### ADR-09 · PWA ahora, Tauri después
Fase 1: PWA que precachea solo la interfaz. Fase 2: Tauri 2.0 + SQLite. Para no cerrar la
puerta, el frontend accede a los datos a través de un módulo por dominio, nunca con `fetch`
suelto en componentes.

### ADR-10 · Vite, no Vite+
Vite 8 cubre lo necesario. Vite+ se evaluará en una rama aparte si unificar lint y tests
compensa el cambio.

### ADR-11 · TypeScript 6.0
`typescript-eslint` aún no admite TypeScript 7. Subir cuando lo haga.

### ADR-12 · Listados paginados en el servidor

Regla para todo módulo (catálogo, conteo, kardex, stock mínimo, ventas, caja, comprobantes):

- Todo listado acepta `page` y `per_page` (25 por defecto, 10 en el historial de costos, tope 100)
  y responde `total`, `pagina` y `por_pagina`. Los filtros se aplican en la API.
- En las tablas que crecen, filtros y órdenes usan índice; lo que hoy no, está anotado abajo.
- Lo que se muestra por fila se carga por adelantado:
  `ListadosTest` falla si traer más filas hace más consultas. En lo que crece rápido se mide con
  `explain analyze` y volumen antes de darlo por bueno.
- En la web, los filtros de texto esperan 250 ms, las respuestas atrasadas se descartan y no se
  vuelve a pedir lo que ya está a la vista.

**Revisión del 2026-12-24** (8 000 repuestos, 6 000 compras, 150 000 movimientos):

| Listado | Paginado | Filtros en la API | Consulta más pesada |
|---|---|---|---|
| Catálogo | sí | texto, inactivos, vehículo | 3 ms; con texto o código, hasta 40 ms |
| Proveedores | sí | RUC o nombre, inactivos | menos de 1 ms |
| Compras | sí | proveedor o número, estado | menos de 1 ms (antes 2 ms) |
| Por regularizar | sí | ninguno | menos de 1 ms (antes 25 ms) |
| Historial de costos | sí | el repuesto | menos de 1 ms |
| Faltan contar | sí | ninguno | 10 ms |
| Kardex de la ficha | sí | fechas y tipo | 10 ms con 20 000 movimientos en un repuesto |
| Stock mínimo | sí | texto, categoría y anaquel | 1 ms con 8 000 repuestos (4 ms por texto) |
| Usuarios | sí, desde esta revisión | ninguno | son pocas cuentas |
| Clientes | sí | documento o nombre | 1 a 7 ms con 50 000; lo que pesa es contar el total |
| Historial de cajas | sí | fechas | 1 ms con 3 000 cajas |
| Movimientos de una caja | sí | ninguno | son los de un turno |
| Ventas | sí | fechas, estado, medio, vendedor, caja | 1 a 50 ms con 150 000; lo que pesa es contar el total |
| Quienes han vendido | sí | ninguno | 1 ms; son pocas cuentas |

Pendiente, anotado y sin urgencia:

- `GET /vehiculos` trae todos los autos con repuestos para llenar el filtro. Cuando pasen de unos
  cientos, pedir marcas, luego modelos, luego motores.
- Marcas y categorías (`/catalogo/opciones`), equivalencias y compatibilidades de una ficha van
  enteras: las acota el catálogo o el repuesto.
- La búsqueda por texto o código del catálogo recorre los repuestos. Con decenas de miles habrá que
  partirla en consultas que usen índice.
- Sin filtros todavía en «Por regularizar» y «Faltan contar» (el conteo busca con el lector).
- Las series no son un listado: son cuatro casilleros fijos por ambiente.

### ADR-13 · Despliegue portable
La API se publica como una imagen (`apps/api/Dockerfile`) y la web como archivos estáticos: nada
depende de un hosting concreto. Destinos previstos: Netlify para la web; Google Cloud Run u Oracle
Cloud para la API. No comparte cuentas, proyectos ni base con otros sistemas. Pasos en
`docs/domain/deploy-checklist.md`. *Coste:* sin archivo que cree los servicios solo.

## Seguridad de la web

El token vive en el navegador, así que la CSP es su defensa frente a código inyectado.

- `netlify.toml` parte de `default-src 'none'` y solo abre lo propio: sin código ni estilos en línea y
  sin poder mostrarse dentro de otra página. En otro hosting hay que llevar las mismas cabeceras.
- La cabecera no conoce la dirección de la API y admite cualquier `https:`. Al compilar,
  `apps/web-admin/csp.ts` añade a la página una segunda política que la limita al origen de
  `VITE_API_URL`; el navegador exige las dos.
- El ticket se imprime en un marco que hereda la CSP. Por eso `imprimirHtml` saca sus `<style>` y los
  pone como hoja construida; la plantilla no puede usar atributos `style="…"`.
- En desarrollo no hay CSP: lo nuevo que cargue algo de fuera, o inserte estilos, se prueba compilado.

## Disponibilidad

`GET /api/vivo` responde `200` si la API y la base contestan, `503` si no. Better Stack lo
vigila de **07:00 a 23:00 America/Lima**; fuera de esa ventana no alerta. En Cloud Run la API se
apaga sin uso: el monitor debe tolerar el primer arranque.

## Alineación con `docs/domain`

Las listas de `docs/domain/` guían la facturación y el despliegue. Donde difieren de lo ya
construido, manda esto:

| En `docs/domain` | En el proyecto |
|---|---|
| `SUNAT_MODE`, `SUNAT_SOL_USER`, `SUNAT_SOL_PASS`, `SUNAT_CERT_BASE64` | nombres de `apps/api/.env.example`; se cierran al implementar |
| Estados `ACCEPTED`, `OBSERVED`, `REJECTED` | `aceptado`, `observado`, `rechazado` |
| Resumen diario | fuera del MVP: boletas una por una, se anulan con nota de crédito |
| Comunicación de baja | el esquema ya la admite para facturas; el envío aún no está implementado |

Al implementar la facturación: leer las notas del CDR además del código. Los plazos de envío y el
umbral para identificar al comprador ya se confirmaron y están en `sunat-greenter-checklist.md`.

## Pendiente de fases posteriores

Sentry y respaldo de la base.

**Mejora futura de comprobantes:** representación impresa en A4 además del ticket, por si una factura
la necesita. Hoy solo sale en 80 mm.

**Módulo de Ventas:** rechazar la venta de un repuesto con precio 0 («sin precio»).

**Mejora menor del catálogo:** poder corregir cómo se escribió una marca o un modelo de vehículo
(mayúsculas y minúsculas). Hoy queda la primera forma y no hay pantalla para cambiarla.

**Mejora menor de compras:** si falta crear un proveedor o un repuesto a media factura, avisar de
los cambios sin guardar (o guardar el borrador solo). Hoy, al salir del formulario se pierde lo
no guardado.

**Mejora futura de inventario:** fijar el stock mínimo de muchos repuestos a la vez. Hoy se pone uno
por uno al editar cada repuesto, y sin mínimo no hay aviso.

**Mejora futura del mostrador:** avisar antes de salir con una venta a medio armar, o guardarla
para retomarla. Hoy se pierde al cambiar de pantalla o recargar.

**Mejora menor de accesibilidad (no bloquea):** algunos controles no llegan a 44 px.

- En una tableta en horizontal (1024 px o más) se ve el diseño de escritorio: los enlaces de las
  filas miden 18–20 px y el teléfono de Proveedores, 36 px. Se podría decidir por si la pantalla es
  táctil y no por el ancho.
- El botón «Editar» de Usuarios, desde 1024 px.
- Los enlaces de la lista de equivalencias, que no es una tabla.

**Antes de producción (facturación):**

- Dar de alta en «Tienda» las series de nota de crédito, `FC…` (facturas) y `BC…` (boletas), del
  ambiente de producción. Sin ellas no se puede devolver.

## Facturación electrónica (decisiones aprobadas)

1. Toda venta lleva comprobante: boleta por defecto, sin datos del cliente hasta S/ 700; factura solo
   con RUC.
2. SUNAT no frena la venta: el número se fija al cobrar y el envío se reintenta con ese mismo número.
3. Con la caja de la venta abierta se anula la venta; con la caja cerrada, el efectivo devuelto sale
   de la caja actual como egreso. En ambos casos el comprobante se corrige con nota de crédito.
4. Solo el admin emite notas de crédito. Admin y contador ven y descargan; el vendedor imprime al
   cobrar y sigue sin ver las ventas de la caja abierta.
5. DNI y RUC se escriben a mano; la consulta automática queda para después.
6. Todo se construye y prueba contra SUNAT beta. Pasar a producción es una decisión aparte
   (`SUNAT_AMBIENTE=produccion`).

### Emisor, series y clientes

- Los datos del emisor y las series se cargan desde «Tienda», nunca en el repositorio.
- Hay una serie por comprobante (factura, boleta y sus notas de crédito) y por ambiente. Una serie
  que ya numeró comprobantes no se cambia.
- El documento del cliente es único por tipo. La bitácora no guarda nombres ni documentos.

### La emisión

- La boleta (por defecto) o factura nace en la misma transacción que la venta: número, XML UBL 2.1
  firmado y venta quedan juntos o no queda nada. El correlativo sale de bloquear la fila de la serie.
- Emite la instalación que tiene `SUNAT_CERTIFICADO_RUTA`. Sin certificado y en pruebas se vende
  sin comprobante; con `SUNAT_AMBIENTE=produccion` no se vende nada que no se pueda emitir.
- No se factura una línea en S/ 0.00: las transferencias gratuitas no están contempladas.
- El XML firmado queda en `comprobantes.xml_firmado` hasta que el envío lo guarde como archivo.
- Una venta con comprobante no se anula desde la venta: se corrige con nota de crédito. La
  excepción es un comprobante rechazado por SUNAT, sin notas, que no vale y no tiene qué corregir.

### La nota de crédito

- `POST /api/ventas/{venta}/notas-credito` (solo admin, con `Idempotency-Key`): líneas y cantidades
  a devolver, motivo y medio. Número (`FC`/`BC`), XML firmado, stock y dinero van en una sola
  transacción; el envío sale después, por la misma cola.
- Cada nota corrige un solo comprobante. Entre todas no pasan de lo vendido, línea por línea; el
  importe es proporcional a lo pagado y la última devolución de una línea se lleva el resto.
- Motivo del catálogo 09: `01` si devuelve todo con la caja de la venta abierta, `06` si devuelve
  todo después, `07` si es una parte.

| Caso | Venta | Stock | Dinero |
|---|---|---|---|
| Todo, con su caja abierta | queda `anulada` | `anulacion_venta` | el cobro sale del arqueo |
| Parte, o con su caja cerrada | sigue `completada` | `devolucion` | según el medio elegido |

- En efectivo es un egreso de la caja abierta ahora (sin caja abierta no se puede) y se redondea a
  favor del cliente, a S/ 0.10. Por otro medio se anota en `devolucion_caja_id` y el arqueo lo
  muestra aparte, para cotejar con la app o el banco.
- La nota no sale hacia SUNAT antes que el comprobante que corrige.
- **Si SUNAT rechaza una nota**, se vuelve a emitir con `POST /api/comprobantes/{id}/reemision`
  (solo admin, con `Idempotency-Key`): mismo contenido, otro número, otra firma y la misma cola. Es
  solo el documento. El stock, el dinero y lo devuelto se quedan en la primera, y la nueva apunta a
  ella con `reemplaza_id`. Cada nota se reemplaza una vez; si rechazan la nueva, se reemite esa.
- **Limitación conocida:** la reemisión repite cliente, motivo e importes; solo toma de nuevo los datos
  de «Tienda» y el certificado. Si SUNAT la rechazó por los datos del cliente, volver a emitirla no lo
  arregla.
- Toda suma de devoluciones ignora las que tienen `reemplaza_id`, para no contarlas dos veces.
- **Pendiente:** si SUNAT rechaza el comprobante original cuando ya tiene nota, la nota se queda en
  `pendiente`. Sale en la lista de comprobantes.

### El envío

- El primer intento sale al terminar de responder al mostrador. Por eso **la API debe correr con
  PHP-FPM o FrankenPHP**: así el cobro no espera cuando SUNAT demora o no responde. Con
  `php artisan serve` sí esperaría.
- Donde el hosting corta la CPU al responder (Cloud Run con cobro por petición),
  `SUNAT_ENVIO_AL_RESPONDER=false`: la venta no intenta el envío y lo hace la tarea de reintentos
  dentro de su propia petición, sin empezar otro pasados 45 s.
- Lo atrasado lo atiende el Cron de Supabase (`docs/database/cron-reintentos.sql`): cada hora, de
  07:00 a 23:00 de Lima, la base mira si hay algo pendiente y solo entonces llama a
  `POST /api/tareas/enviar-comprobantes` con la clave `TAREAS_CLAVE`. La API responde `202` y
  atiende después, del más antiguo al más nuevo. A mano: `php artisan comprobantes:enviar`.
- Cada envío lo toma un solo proceso. Los reintentos esperan 5, 15, 60, 180 y luego 360 minutos, y
  usan el mismo número y el mismo XML.
- Solo se envía lo del ambiente en uso: un comprobante de pruebas nunca sale hacia producción.

| Respuesta de SUNAT | Estado | ¿Se reintenta? |
|---|---|---|
| Constancia (CDR) con código 0 | `aceptado`, u `observado` si trae notas | no |
| Constancia con código desde 4000 | `observado` | no |
| Código de 2000 a 3999 | `rechazado` | no |
| 1033, ya lo tenía registrado | `enviado`: falta su constancia | no |
| Sin conexión, error del servidor u otra excepción | `pendiente` | sí |

Respondido el envío, el XML, la constancia y el ticket en PDF pasan al bucket privado
`sunat-comprobantes`, en `ambiente/RUC/año/mes/`; el XML y la constancia se borran de la base. Lo
rechazado no lleva ticket. Sin Supabase configurado, o si la subida falla, se
quedan en la base.

### La lista de comprobantes

- `GET /api/comprobantes` (admin y contador): paginada, lo más reciente primero y solo del ambiente
  en uso. Filtros: `desde` y `hasta` (días de Lima), `tipo`, `estado` y `q` (serie y número, número,
  documento o nombre del cliente). No carga el XML ni la constancia.
- Entran las ventas de la caja abierta: ni el admin ni el contador arquean a ciegas. El vendedor no
  tiene lista.
- `GET /api/comprobantes/{id}/xml` y `cdr` salen de la base mientras esperan y, ya archivados, del
  bucket. La API los trae con su clave: el navegador no recibe ninguna dirección de Supabase. El PDF
  es el ticket de 80 mm.
- El aviso (`GET /api/comprobantes/resumen`, también en Inicio) cuenta los `pendiente`, con la fecha
  del más antiguo, y los rechazados. Un rechazo cuya venta ya se anuló no cuenta, ni una nota
  ya reemplazada. Los `enviado`
  tampoco: SUNAT los tiene y falta traer su constancia; se ven filtrando por estado.

### La representación impresa

- Un ticket de 80 mm. La API arma un solo HTML (`resources/views/ticket.blade.php`): el mostrador lo
  imprime tal cual y el PDF sale de ese mismo HTML (dompdf), del largo de la venta.
- El QR lleva lo que pide la RS 113-2018 (anexo A, 6.4), separado con `|`: RUC, tipo, serie, número,
  IGV, total, fecha de Lima, tipo y número de documento del comprador y valor resumen. Sin comprador,
  `0` y `00000000`, como en el XML. Corrección de errores Q.
- En pruebas el ticket dice «Documento de prueba · sin valor tributario».
- `GET /api/ventas/{venta}/ticket` (HTML) y `ticket.pdf`. Quien cobró puede reimprimirlo durante 15
  minutos aunque la caja siga abierta; fuera de eso, valen las reglas del historial de ventas.
- La nota de crédito se imprime desde `GET /api/comprobantes/{id}/ticket` y `ticket.pdf` (admin y
  contador). Dice qué comprobante modifica y por qué.
- El mostrador lo manda a imprimir al cobrar. El navegador muestra su diálogo; para que salga solo,
  en la PC del mostrador se abre Chrome con `--kiosk-printing` y la ticketera como predeterminada.

**Certificado de prueba** (solo desarrollo y beta; nunca se versiona):

```bash
cd apps/api
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=Prueba" -keyout k.pem -out c.pem
cat k.pem c.pem > storage/app/private/certificado-prueba.pem && rm k.pem c.pem
# en .env: SUNAT_CERTIFICADO_RUTA=/ruta/completa/a/certificado-prueba.pem
```

## Reportes (decisiones aprobadas)

- Solo admin y contador, que ven también la caja abierta.
- El día se corta en Lima. Sin fechas, lo que va del mes; el rango es de un año como máximo.
- Las ventas anuladas no cuentan, ni las notas que tengan. Lo devuelto resta el día en que se emite
  la nota, no el de la venta, y a quien hizo la venta.
- Los importes de venta llevan IGV. El margen irá sin IGV, con el costo guardado al vender, y lo
  vendido sin costo conocido se muestra aparte.
- Todo se suma en la base al consultar: no hay tareas programadas ni tablas de resumen.
- Gráficos de barras propios y la sección se carga aparte.
- La exportación es un CSV simple para Excel: no reemplaza el formato oficial del registro de
  ventas de SUNAT.

`GET /api/reportes/ventas` trae hoy, el periodo y el reparto por medio de pago y por vendedor.
`GET /api/reportes/ventas/por-dia` trae un renglón por día, paginado (31 por defecto) y con los
días sin ventas. Ambos reciben `desde` y `hasta`.

### Margen y lo más vendido

- La base sin IGV se saca línea por línea, como en el comprobante; lo exonerado e inafecto no lleva.
- Un costo guardado en 0 es «no se sabe»: esa venta se muestra aparte y no entra en el margen. El
  porcentaje es sobre lo vendido con costo conocido.
- Lo devuelto resta unidades, venta y costo en la fecha de la nota.

`GET /api/reportes/margen` trae las cifras del periodo y
`GET /api/reportes/margen/productos` la lista, paginada, agrupada por `repuesto`, `marca` o
`categoria` y ordenada por `unidades` o `importe`. Ambos aceptan `marca` y `categoria`. Con un año
de 200 000 ventas la lista tarda alrededor de medio segundo sin índices nuevos.

### Exportar las ventas a CSV

`GET /api/reportes/ventas/csv` (admin y contador) recibe `desde` y `hasta`. Es la excepción a la
regla de paginar: entrega el periodo entero, pero lo lee por bloques de 1000 y lo manda según sale.
Con 204 000 renglones tarda unos 3 s y usa unos pocos MB.

- UTF-8 con BOM, separado por comas, con punto decimal. Primero las ventas y después las notas de
  crédito, en negativo. `Total` y los medios de pago suman lo mismo que la pantalla (salvo que una
  venta anulada y su nota caigan en periodos distintos).
- Las anuladas también salen, para no dejar huecos en la numeración: con nota, con sus importes;
  sin nota, en cero.
- Si una nota rechazada se volvió a emitir, los importes van en la nueva, que es la que vale, y el
  medio de pago en la primera, que movió el dinero. Si caen en periodos distintos, el total del CSV
  de cada uno difiere del de la pantalla, que resta en la fecha de la primera.
- Un texto que empieza como fórmula lleva un apóstrofo delante. Un documento que empieza en 0 va
  como `="01234567"` para que Excel no se lo coma.
- Si algo falla a media descarga, la última línea dice `ARCHIVO INCOMPLETO`.
