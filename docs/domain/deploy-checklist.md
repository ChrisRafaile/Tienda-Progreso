# Checklist de Despliegue — Tienda Progreso

> **Stack:** React + TypeScript + Vite (PWA) en **Vercel** · API Laravel + Greenter en **Render** · PostgreSQL + Storage en **Supabase** · Monitoreo en **Better Stack**.  
> **Seguridad:** No guardar contraseñas, tokens, `service_role` keys ni certificados SUNAT en este repositorio público.

---

## 1. Supabase (Base de datos y Storage)

### Conexiones PostgreSQL (`5432` vs `6543`)
| Uso | Puerto | Modo | Notas |
| --- | --- | --- | --- |
| **Migraciones / DDL / Backups / Seeds** | **`5432`** | Session Pooler | Usar en CI/CD o local al correr `php artisan migrate --force` con `DB_DISABLE_PREPARES=false`. Soporta locks de sesión y DDL sin conflictos. |
| **Runtime de la API (Render)** | **`6543`** | Transaction Pooler (Supavisor) | Recomendado para tráfico web/concurrente. Configurar `DB_SCHEMA=progreso`, `DB_SSLMODE=require` y `DB_DISABLE_PREPARES=true` (`PDO::ATTR_EMULATE_PREPARES => true` en `config/database.php`). |

- Verificar que `DB_CONNECTION=pgsql`, `DB_SCHEMA=progreso` y `DB_SSLMODE=require` estén activos en producción.
- Restringir el acceso directo a tablas sensibles mediante **RLS** sin políticas (esquema privado `progreso`, ya contemplado en PR #5).

### Buckets de Storage
| Bucket | Visibilidad | Contenido | Reglas clave |
| --- | --- | --- | --- |
| **`repuestos-media`** | **Público** | Fotos de repuestos para catálogo/POS | Solo lectura pública. Escritura únicamente vía backend (`service_role`). Validar MIME (`image/webp`, `image/jpeg`, `image/png`) y límite **2 MB** (`2097152` bytes). |
| **`sunat-comprobantes`** | **Privado** | XML firmados, CDR `.zip` y PDFs tributarios | **Nunca** hacer público. Descarga solo mediante backend o URLs firmadas temporales (`createSignedUrl` con expiración corta). Límite **2 MB** (`2097152` bytes). |

---

## 2. Render (Backend Laravel + Greenter)

- [ ] Confirmar que el `Dockerfile` / runtime PHP incluye extensiones: `pdo_pgsql`, `soap`, `dom`, `xml`, `xmlwriter`, `zip`, `openssl`, `curl`, `mbstring`.
- [ ] Configurar variables de entorno (solo en el panel de Render, alineadas con `apps/api/.env.example`):
  - `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY=...`, `APP_URL=https://<tu-api>.onrender.com`
  - `CORS_ORIGENES=https://<tu-app>.vercel.app` (permitir solo el dominio oficial de Vercel; añadir previews si se requieren)
  - `DB_CONNECTION=pgsql`, `DB_HOST=...`, `DB_PORT=6543`, `DB_DATABASE=postgres`, `DB_USERNAME=...`, `DB_PASSWORD=...`
  - `DB_SCHEMA=progreso`, `DB_SSLMODE=require`, `DB_DISABLE_PREPARES=true`
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
  - `SUNAT_AMBIENTE=beta` (pasar a `produccion` recién al concluir pruebas)
  - `SUNAT_SOL_USUARIO`, `SUNAT_SOL_CLAVE`, `SUNAT_CERTIFICADO_RUTA` (archivo secreto con el PEM sin contraseña)
- [ ] **Servir la API con PHP-FPM o FrankenPHP**, no con `php artisan serve`: el envío a SUNAT sale después de responder y, sin eso, cada cobro esperaría a SUNAT.
- [ ] `TAREAS_CLAVE` (`openssl rand -hex 32`) y, con la API ya publicada, aplicar `docs/database/cron-reintentos.sql` en Supabase.
- [ ] Ejecutar migraciones usando el Session Pooler (**puerto `5432`**, `DB_DISABLE_PREPARES=false`) antes de habilitar tráfico nuevo.
- [ ] Exponer endpoint liviano `GET /api/vivo` que responda `200 OK` (sin consultas pesadas ni llamadas a SUNAT).
- [ ] Confirmar que `CORS_ORIGENES` no usa `*` en producción.

---

## 3. Vercel (Frontend React + TS + Vite PWA)

- [ ] Framework Preset: **Vite** · Build Command: `npm run build` · Output Directory: `dist`.
- [ ] Definir `VITE_API_URL=https://<tu-api>.onrender.com` en Production (y URL de staging/beta en Preview si aplica).
- [ ] Configurar rewrite SPA en `vercel.json` para que todas las rutas resuelvan a `/index.html`.
- [ ] Evitar caché agresivo sobre el Service Worker (`sw.js` / `manifest.webmanifest`) para que las actualizaciones de la PWA lleguen sin recarga forzada.
- [ ] Desplegar `Production` únicamente desde `main`; usar Preview Deployments para revisar PRs.

---

## 4. Better Stack (Monitoreo y ventana operativa)

- [ ] **Ventana de operación y alertas:** **`07:00–23:00 America/Lima`** (`UTC-5`, Perú no aplica horario de verano).
- [ ] Monitores HTTP principales:
  - `GET https://<tu-api>.onrender.com/api/vivo` (intervalo: 3–5 min durante la ventana activa; esperado: HTTP `200`).
  - `GET https://<tu-app>.vercel.app/` (intervalo: 5 min; esperado: HTTP `200`).
- [ ] Silenciar alertas no críticas fuera de la ventana `07:00–23:00 America/Lima` si el plan de Render hiberna de madrugada.
- [ ] Activar aviso de expiración de certificado SSL del dominio y mantener un recordatorio paralelo para el vencimiento del **CDT SUNAT** (60 y 30 días antes).

---

## 5. Smoke test post-despliegue

- [ ] Abrir la PWA desde Vercel y comprobar carga de activos e instalación PWA.
- [ ] Confirmar respuesta `200` en `/api/vivo` y lectura de catálogo desde Supabase.
- [ ] Subir una imagen de prueba a `repuestos-media` y verificar acceso público.
- [ ] Emitir una **boleta y factura en modo `beta`**, confirmar guardado de XML/CDR en `sunat-comprobantes` (privado) y descarga desde la lista de comprobantes.
- [ ] Verificar que ningún archivo sensible (`.env`, `.pfx`, `.pem`) figure en el repo ni en el bundle `dist/` de Vercel.
