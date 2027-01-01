# Sistema de diseño

**Mostrador técnico.** La interfaz es una herramienta de trabajo: se lee de pie, con un
cliente enfrente y el teclado o el lector de códigos en la mano. Densa, sobria y predecible.
El azul cobalto de la fachada marca acción y selección, nada más.

## Color

Los valores están solo en [`tokens.css`](../apps/web-admin/src/styles/tokens.css); los tests
fallan si aparece un color literal fuera de él o si un par baja del contraste mínimo.

| Token | Uso |
|---|---|
| `--bg-canvas` · `--bg-surface` · `--bg-elevated` | fondo · paneles y tablas · menús y diálogos |
| `--text-primary` · `--text-muted` | contenido · etiquetas y ayudas |
| `--border-subtle` | separar filas y zonas (decorativo) |
| `--border-strong` | contorno de campos y controles (≥ 3:1) |
| `--accent`, `--accent-hover`, `--accent-soft`, `--on-accent` | acción principal, selección, foco |
| `--status-success` · `-warning` · `-danger` (y `-soft`) | estados |

El estado nunca se comunica solo con color: icono o texto siempre.

## Logo

Reproduce el letrero de la fachada: nombre terracota con borde crema sobre azul, y la dirección en una
franja más oscura. Los trazos salen de la tipografía Bevan (licencia OFL), estrechada; no se carga ninguna
fuente. Está en `shared/ui/logo.tsx`:

| Pieza | Dónde |
|---|---|
| `Letrero` | inicio de sesión |
| `Nombre` | barra lateral y cabecera del celular |
| `Monograma` | barra plegada, cabecera sin sesión; el mismo dibujo es `public/icono.svg` y los íconos de la app |
| `apps/api/resources/marca/ticket.svg` | ticket de 80 mm, en negro y sin fondo |

Los tokens `--marca-*` son solo del logo y no cambian con el tema. La interfaz sigue usando `--accent`.

## Tipografía y datos

- IBM Plex Sans para la interfaz; IBM Plex Mono (clase `dato`) para SKU, OEM, `S/`, RUC y series.
- Montos alineados a la derecha, siempre con dos decimales: `S/ 1,250.00`.
- Escala fija: 12 · 14 · 16 · 18 · 20 px. Sin tamaños fluidos.

## Disposición

| Ancho | Navegación | Tablas |
|---|---|---|
| ≥ 1024 px | barra lateral fija | densas, fila de 36 px |
| 640–1023 px | barra lateral plegada | primera columna fija, desplazamiento horizontal |
| < 640 px | menú lateral que se abre desde la cabecera | cada fila pasa a tarjeta |

Controles táctiles de 44 px como mínimo. La venta se completa solo con teclado.

### Buscador y lector de códigos

El lector escribe el código y pulsa Enter. Por eso el buscador se enfoca solo (salvo en
pantallas táctiles, para no abrir el teclado), Enter con un único resultado abre su ficha y el
texto queda seleccionado para que la siguiente lectura lo reemplace. Las flechas recorren los
resultados y Escape limpia. En un formulario, el Enter del lector no guarda: en el
ingreso rápido pasa al campo siguiente y, desde el último, al botón. El
Enter del lector nunca confirma una acción: al enlazar sustitutos solo busca, y se confirma con
flecha y Enter o con un clic. En compras, leer un código con un solo resultado agrega
la línea y deja el foco en el buscador para la siguiente lectura: agregar no guarda nada. En el
conteo, una lectura abre el repuesto con el foco en la cantidad, y al guardar el foco vuelve al
buscador.

En el mostrador cada lectura es una unidad y el foco sigue en el buscador. Lo que se teclea fuera
de un campo va al buscador, para que una lectura nunca pulse el botón que tenga el foco. Enter con
el buscador vacío salta al cobro; dentro del cobro avanza de campo en campo y, desde el último,
solo deja el foco en «Cobrar». En pantallas táctiles el buscador tampoco se enfoca solo después
de cobrar, para no tapar el vuelto.

## Estados obligatorios por vista

| Estado | Regla |
|---|---|
| Carga | esqueleto con la forma real de la tabla o ficha; sin spinner central |
| Vacío | qué falta y el botón que lo resuelve |
| Error | qué pasó y cómo seguir; en SUNAT, código y descripción del CDR |
| Toast | éxito, advertencia o error, en el mismo sitio; lo crítico además queda en la vista |

## Componentes

shadcn/ui copiado en `src/shared/ui/` y vestido con los tokens: sin clases `dark:` (el tema lo
resuelven los tokens), controles de 44 px y el foco visible global. `campo`, `avisos` y
`estado-error` son propios, igual que `buscador`, `tabla`, `paginacion`, `estado-vacio` y
`filtro-bajas`, que comparten catálogo y proveedores. Lo dado de baja se marca con la etiqueta
«De baja», sin atenuar la fila: la opacidad baja el contraste de AA. Un solo botón primario por
vista. Sin modales si cabe en la misma pantalla. Iconos Lucide, un solo grosor.

## Evitar

Rejillas de tarjetas idénticas, cifras gigantes de adorno, degradados, vidrio, franjas de
color a un lado de un panel, emojis como iconos y animaciones de entrada. Transiciones de
150–200 ms, solo para mostrar un cambio de estado, y respetando `prefers-reduced-motion`.

## Revisión antes de cada PR de interfaz

1. Claro y oscuro, a 360, 768 y 1280 px.
2. Recorrido completo con teclado y foco visible.
3. Los cuatro estados presentes.
4. Skills de revisión: `impeccable` (`audit`, `critique`) y `ui-ux-pro-max`.
