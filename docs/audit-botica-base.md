# Auditoría de `botica-san-juan` como base

Revisión de solo lectura del repositorio público `ChrisRafaile/botica-san-juan`
(commit `3ea6b99`). Es una lectura de estructura y de las piezas relevantes, no una revisión
línea por línea ni una auditoría de seguridad.

## Se reutiliza (misma idea, casi igual)

| Patrón | Origen | Destino |
|---|---|---|
| Idempotencia por `Idempotency-Key` con huella del cuerpo y repetición de la respuesta | `app/Http/Middleware/Idempotencia.php` | `apps/api`, aquí **obligatoria** |
| Correlativo con fila de serie bloqueada (`FOR UPDATE`) | `app/Models/SerieComprobante.php` | `series_comprobante` |
| Extracción del IGV del precio; el IGV sale de la resta | `app/Services/DesgloseFiscalService.php` | acción de facturación |
| Stock anterior y posterior en cada movimiento | migración `movimientos_stock` | kardex, aquí aplicado por disparador |
| Tests sobre PostgreSQL, no SQLite | `phpunit.xml`, `ci-cd.yml` | al existir migraciones |
| `trustProxies` detrás de Render | `bootstrap/app.php` | ya aplicado |
| Depuración de datos personales antes de enviar a Sentry (lista blanca) | `app/Support/Observabilidad/` | fase de observabilidad |
| Fin de línea normalizado y lockfiles versionados | `.gitattributes` | ya aplicado |

## Se adapta

| Patrón | Cambio |
|---|---|
| Caja con apertura, movimientos, arqueo y cierre | una sola caja abierta; no se vende sin ella |
| Microservicio `servicio-sunat` (Greenter) | Greenter dentro de la API (ADR-02) |
| Endpoint `/api/salud`; disponibilidad documentada 08:00–22:00 | `/api/vivo`; ventana 07:00–23:00 |
| Rol `administrador` comprobado por middleware | cuatro roles y políticas por acción |
| Zona horaria de la app en Lima | UTC en la base, Lima en pantalla (ADR-05) |
| Compras con factor, percepción y flete | compra simple; se amplía si las facturas reales lo piden |
| Barrido de secretos propio en PowerShell | gitleaks en CI |
| `.gitignore` | reglas de secretos, certificados y volcados, sin las rutas propias de la botica |

## Se descarta

- Dominio farmacéutico: lotes y vencimientos (FEFO), DIGEMID, recetas, interacciones.
- Portal de clientes, carrito, pasarela de pago y acceso con Google.
- Vue y Pinia (aquí React); Neon (aquí Supabase).
- Venta sin conexión y app de escritorio: fase 2.
- Asistente con IA, comisiones y avisos de pago móvil: fuera del MVP.
- `legacy-php/` y material académico.

## Lecciones que se vuelven reglas

- Varios controladores superan 400 líneas y algunos servicios 500: aquí los controladores
  delegan en `Actions/` y el lint avisa al pasar el límite.
- Las columnas `timestamp` sin zona obligaron a una migración de conversión: solo `timestamptz`.
- El dinero se calculaba con `float`: aquí `numeric` y céntimos.
