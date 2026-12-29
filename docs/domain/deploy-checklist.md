# Checklist de Despliegue — Tienda Progreso

> **Stack:** React + TypeScript + Vite (PWA) en **Netlify** · API Laravel + Greenter en un contenedor (**Google Cloud Run** u **Oracle Cloud**) · PostgreSQL + Storage en **Supabase** · Monitoreo en **Better Stack**.  
> **Seguridad:** No guardar contraseñas, tokens, `service_role` keys ni certificados SUNAT en este repositorio público.

---

## 1. Supabase (Base de datos y Storage)

### Conexiones PostgreSQL (`5432` vs `6543`)
| Uso | Puerto | Modo | Notas |
| --- | --- | --- | --- |
| **Migraciones / DDL / Backups / Seeds** | **`5432`** | Session Pooler | Usar en CI/CD o local al correr `php artisan migrate --force` con `DB_DISABLE_PREPARES=false`. Soporta locks de sesión y DDL sin conflictos. |
| **Runtime de la API** | **`6543`** | Transaction Pooler (Supavisor) | Recomendado para tráfico web/concurrente. Configurar `DB_SCHEMA=progreso`, `DB_SSLMODE=require` y `DB_DISABLE_PREPARES=true` (`config/database.php`). |

- Verificar que `DB_CONNECTION=pgsql`, `DB_SCHEMA=progreso` y `DB_SSLMODE=require` estén activos en producción.
- Restringir el acceso directo a tablas sensibles mediante **RLS** sin políticas (esquema privado `progreso`, ya contemplado en PR #5).

### Buckets de Storage
| Bucket | Visibilidad | Contenido | Reglas clave |
| --- | --- | --- | --- |
| **`repuestos-media`** | **Público** | Fotos de repuestos para catálogo/POS | Solo lectura pública. Escritura únicamente vía backend (`service_role`). Validar MIME (`image/webp`, `image/jpeg`, `image/png`) y límite **2 MB** (`2097152` bytes). |
| **`sunat-comprobantes`** | **Privado** | XML firmados, CDR `.zip` y PDFs tributarios | **Nunca** hacer público. Descarga solo mediante backend o URLs firmadas temporales (`createSignedUrl` con expiración corta). Límite **2 MB** (`2097152` bytes). |

---

## 2. API: una sola imagen, dos destinos

`apps/api/Dockerfile` sirve igual en los dos: FrankenPHP, sin root, en el puerto `PORT` (8080), solo HTTP
(el HTTPS lo pone quien va delante) y con los registros en `stderr`. La configuración se guarda al
arrancar, así que cambiar una variable solo pide reiniciar. `GET /api/vivo` responde `200`, o `503` en
unos 5 s si la base no contesta. En el disco no queda nada que haya que conservar.

| | Google Cloud Run | Oracle Cloud Always Free |
| --- | --- | --- |
| Qué es | Contenedor que se apaga sin uso | Máquina propia, siempre encendida |
| Pide tarjeta | Sí: cuenta de facturación | Sí, para el registro |
| Límite gratuito al mes | 180 000 vCPU-s, 360 000 GiB-s y 2 millones de peticiones | 2 OCPU y 12 GB (Ampere A1), 200 GB de disco |
| Primer uso tras un rato | Unos segundos de arranque | Inmediato |
| Mantenimiento | Ninguno | Actualizar el sistema y Docker |
| Riesgo | Cobra si se pasa: poner alerta de presupuesto | Puede recuperar máquinas ociosas (7 días con poco uso) o no tener cupo |

Límites leídos el 2026-12-29; conviene confirmarlos antes de publicar.

### Variables

Los secretos van solo en el hosting, nunca en el repositorio. Las demás, como en `apps/api/.env.example`.

| Variable | Valor |
| --- | --- |
| `APP_KEY` 🔒 | `base64:` seguido de lo que dé `openssl rand -base64 32` |
| `APP_URL` | `https://<api>` |
| `CORS_ORIGENES` | `https://<web>.netlify.app`, sin barra final; nunca `*` |
| `DB_HOST` · `DB_PORT` · `DB_DATABASE` · `DB_USERNAME` | los del Transaction Pooler: puerto `6543` |
| `DB_PASSWORD` 🔒 | la de la base |
| `DB_SCHEMA` · `DB_SSLMODE` · `DB_DISABLE_PREPARES` | `progreso` · `require` · `true` |
| `SUPABASE_URL` · `SUPABASE_SERVICE_ROLE_KEY` 🔒 | del proyecto de Supabase |
| `TAREAS_CLAVE` 🔒 | `openssl rand -hex 32`, la misma que en Vault |
| `SUNAT_AMBIENTE` | `beta` hasta terminar las pruebas |
| `SUNAT_SOL_USUARIO` · `SUNAT_SOL_CLAVE` 🔒 | usuario sin el RUC |
| `SUNAT_CERTIFICADO_RUTA` | `/run/secretos/sunat.pem`, el PEM 🔒 montado como archivo |
| `SUNAT_ENVIO_AL_RESPONDER` | `false` en Cloud Run; en una máquina no se pone |

`APP_ENV`, `APP_DEBUG`, `LOG_CHANNEL` y `LOG_LEVEL` ya vienen en la imagen.

### Migraciones y primer administrador

Desde cualquier equipo con Docker y el repositorio clonado; Cloud Shell de Google sirve desde el
celular. `migrar.env` lleva las variables `DB_*` del **Session Pooler** (puerto `5432`,
`DB_DISABLE_PREPARES=false`), sin comillas, y se borra al terminar.

```bash
docker build -t progreso-api apps/api
docker run --rm --env-file ~/migrar.env progreso-api php artisan migrate --force
docker run --rm -it --env-file ~/migrar.env progreso-api php artisan usuario:crear <usuario>
rm ~/migrar.env
```

### Opción A · Google Cloud Run

Se hace desde Cloud Shell, con el repositorio clonado y un proyecto propio para la tienda.

1. En **Facturación → Presupuestos**, una alerta de 1 dólar. Avisa, no corta el servicio.
2. Activar los servicios:
   ```bash
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
   ```
3. Guardar los secretos: `app-key`, `db-password`, `supabase-clave`, `tareas-clave`, `sol-clave` y
   `sunat-pem`. Son seis, justo las versiones activas gratuitas: al cambiar uno, destruir la anterior.
   ```bash
   read -rs V && printf %s "$V" | gcloud secrets create db-password --data-file=-; unset V
   gcloud secrets create sunat-pem --data-file=sunat.pem && rm sunat.pem
   ```
4. Dar a la cuenta de servicio de Cloud Run el papel **Usuario con acceso a secretos de Secret Manager**.
5. Escribir el resto de variables en `~/progreso.yaml` (`NOMBRE: "valor"`), incluida
   `SUNAT_ENVIO_AL_RESPONDER: "false"`, y publicar:
   ```bash
   gcloud run deploy progreso-api --source apps/api --region us-east1 --allow-unauthenticated \
     --cpu 1 --memory 512Mi --max-instances 1 --concurrency 40 --cpu-throttling \
     --env-vars-file ~/progreso.yaml \
     --set-secrets "APP_KEY=app-key:latest,DB_PASSWORD=db-password:latest,SUPABASE_SERVICE_ROLE_KEY=supabase-clave:latest,TAREAS_CLAVE=tareas-clave:latest,SUNAT_SOL_CLAVE=sol-clave:latest,/run/secretos/sunat.pem=sunat-pem:latest" \
     --startup-probe httpGet.path=/api/vivo,timeoutSeconds=8,periodSeconds=10,failureThreshold=6
   ```
6. En Artifact Registry, una política que conserve solo las últimas imágenes: gratis hay 0.5 GB.

- **`SUNAT_ENVIO_AL_RESPONDER=false`:** con cobro por petición no hay CPU después de responder. El
  comprobante sale numerado y firmado, y a SUNAT lo manda el Cron de Supabase: hasta una hora después,
  o a la mañana siguiente si se vendió de noche. Sin el Cron no se envía nada.
- El cobro por instancia (`--no-cpu-throttling`) enviaría al momento, pero lo gratuito da para unas 67
  horas al mes: no cubre el horario de la tienda.
- **`--max-instances 1`:** los límites de intentos se guardan en el contenedor y no se comparten.
- No usar `/api/vivo` como *liveness*: con la base caída, Cloud Run reiniciaría la API sin parar.

### Opción B · Oracle Cloud Always Free

1. Elegir bien la región al registrarse: no se puede cambiar y lo gratuito solo vale allí. Cuanto más
   cerca de la base, mejor.
2. Crear una máquina `VM.Standard.A1.Flex` con Ubuntu, dentro de 2 OCPU y 12 GB. En su lista de
   seguridad, abrir los puertos 80 y 443.
3. Apuntar un dominio o subdominio a su IP pública: sin él no hay HTTPS.
4. Instalar Docker con Compose y clonar el repositorio. En `apps/api/`, crear `.env` (`chmod 600`) con
   las variables, sin comillas, más `DOMINIO=<api>`.
5. Para facturar, copiar el PEM como `apps/api/sunat.pem`, que lo pueda leer el usuario 33 del
   contenedor (`chown 33 sunat.pem && chmod 400 sunat.pem`), y descomentar `volumes` en `compose.yaml`.
6. Arrancar. El segundo contenedor, Caddy, consigue y renueva el certificado HTTPS.
   ```bash
   cd apps/api && docker compose up -d --build
   docker compose ps            # la API debe decir «healthy»
   docker compose logs -f api
   ```
7. Para actualizar: copia de la base, `git pull`, migraciones y otra vez `docker compose up -d --build`.

La API no se publica por su puerto: solo se entra por Caddy, que es de quien se fía para saber la IP
real de cada persona.

---

## 3. Web: Netlify

- [ ] Importar el repositorio. `netlify.toml` ya trae carpeta, comando, rutas de la SPA y cabeceras.
- [ ] **Publicar a mano.** Nada más crear el sitio, desactivar la publicación automática en su
  configuración de compilación. El plan gratuito da 300 créditos al mes y cada publicación en
  producción gasta 15: unas 20. Al agotarlos, el sitio se detiene hasta el mes siguiente. Se publica
  desde `main`, juntando varios cambios, con el botón de lanzar publicación.
- [ ] Definir `VITE_API_URL=https://<api>/api`, **con `/api` al final**. Queda dentro de la web: al
  cambiarla hay que volver a publicar. También fija a qué dirección deja conectarse la CSP: tiene que
  ser `https://`.
- [ ] Poner la dirección que dé Netlify en `CORS_ORIGENES` de la API. Las vistas previas de los PR
  abren, pero no podrán ingresar: su dirección no está permitida, y así debe ser.
- [ ] Comprobar que `sw.js` responde `max-age=0` y los archivos de `/assets/`, `immutable`.
- [ ] Con la consola del navegador abierta: ingresar, cobrar, imprimir un ticket y bajar un CSV. No debe
  salir ningún aviso de «Content Security Policy».

---

## 4. Better Stack (Monitoreo y ventana operativa)

- [ ] **Ventana de operación y alertas:** **`07:00–23:00 America/Lima`** (`UTC-5`, Perú no aplica horario de verano).
- [ ] Monitores HTTP principales:
  - `GET https://<api>/api/vivo` (intervalo: 3–5 min durante la ventana activa; esperado: HTTP `200`).
  - `GET https://<web>.netlify.app/` (intervalo: 30 min, porque cada visita gasta créditos; esperado: HTTP `200`).
- [ ] Silenciar alertas no críticas fuera de la ventana `07:00–23:00 America/Lima` si la API se apaga sin uso (Cloud Run).
- [ ] Activar aviso de expiración de certificado SSL del dominio y mantener un recordatorio paralelo para el vencimiento del **CDT SUNAT** (60 y 30 días antes).

---

## 5. Smoke test post-despliegue

- [ ] Abrir la PWA desde Netlify y comprobar carga de activos e instalación PWA.
- [ ] Confirmar respuesta `200` en `/api/vivo` y lectura de catálogo desde Supabase.
- [ ] Subir una imagen de prueba a `repuestos-media` y verificar acceso público.
- [ ] Emitir una **boleta y factura en modo `beta`**, confirmar guardado de XML/CDR en `sunat-comprobantes` (privado) y descarga desde la lista de comprobantes.
- [ ] Verificar que ningún archivo sensible (`.env`, `.pfx`, `.pem`) figure en el repo ni en el bundle `dist/` de Netlify.
