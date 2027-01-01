# Respaldo diario cifrado — Tienda Progreso (S/ 0/mes)

> **Estado:** workflow listo en [`.github/workflows/respaldo.yml`](../../.github/workflows/respaldo.yml), pendiente de configurar secretos en GitHub Actions y validar con una restauración real antes de producción.  
> **Aislamiento:** este respaldo es exclusivo de **Tienda Progreso**. Usar un bucket y una Application Key propios en Backblaze B2 (sin compartir permisos con otros proyectos).

---

## 1. Resumen

- **Horario:** todos los días a las **`03:30 America/Lima`** (`30 8 * * *` en UTC, sin horario de verano).
- **Qué respalda:**
  - Esquema PostgreSQL **`progreso`** con `pg_dump --format=custom --no-owner --no-privileges` por el **puerto `5432`** (Session Pooler, nunca `6543`).
  - Bucket privado **`sunat-comprobantes`** completo (XML firmados, CDR `.zip` y PDFs).
- **Cifrado:** **`age`** antes de salir del runner (solo `AGE_PUBLIC_KEY` vive en GitHub Actions).
- **Integridad:** `manifest-YYYY-MM-DD.sha256` dentro del `.tar` y archivo lateral `respaldo-YYYY-MM-DD.tar.age.sha256`.
- **Almacenamiento:** **Backblaze B2** (tier gratuito de **10 GB/mes**, sin tarjeta, API compatible con S3).
- **Retención:** **30 diarios + 12 mensuales** + **archivo anual** de comprobantes (`anuales/comprobantes-YYYY.tar.gz.age`).

---

## 2. Configuración en Backblaze B2

1. Crear un bucket **privado** exclusivo para Tienda Progreso (ej. `tienda-progreso-respaldos`).
2. Anotar el **S3 Endpoint** del bucket (ej. `https://s3.us-east-005.backblazeb2.com`). Si la región difiere de `us-east-005`, ajustar `AWS_DEFAULT_REGION` en el workflow si es necesario.
3. Crear una **Application Key** restringida **únicamente a ese bucket** (nunca usar la Master Application Key):
   - *Allow access to Bucket(s)*: solo `tienda-progreso-respaldos`.
   - *Type of Access*: `Read and Write` (o solo `Write` + `List` si B2 lo permite).
   - Sin permisos sobre otros buckets.
4. Configurar las **Lifecycle Rules** en B2 (o vía CLI S3):
   - Prefijo **`diarios/`**: ocultar/borrar archivos con más de **30 días**.
   - Prefijo **`mensuales/`**: ocultar/borrar archivos con más de **365 días** (12 mensuales).
   - Prefijo **`anuales/`**: **sin borrado automático** (conservación tributaria de comprobantes electrónicos en Perú).

---

## 3. Claves de cifrado (`age`)

Generar el par de claves **en tu computadora local** (nunca en CI):

```bash
age-keygen -o clave-respaldo-progreso.txt
```

El archivo contendrá:
- **Clave pública (`age1...`)** → se carga como secreto **`AGE_PUBLIC_KEY`** en GitHub Actions.
- **Clave privada (`AGE-SECRET-KEY-...`)** → **NUNCA** subirla a GitHub, Render, Supabase ni al repositorio.

Resguardar la clave privada en **dos lugares independientes**:
1. Gestor de contraseñas personal (ej. Bitwarden o 1Password).
2. Copia física offline (USB cifrado o impresa en lugar seguro).

> Si se pierde la clave privada, **no existe forma de descifrar los respaldos**.

---

## 4. Secretos de GitHub Actions

Configurar en *Settings → Secrets and variables → Actions*:

| Secreto | Descripción |
| --- | --- |
| `DB_BACKUP_URL` | URI PostgreSQL de Supabase por **puerto `5432`** (Session Pooler, `sslmode=require`). |
| `SUPABASE_URL` | URL base del proyecto Supabase (`https://<ref>.supabase.co`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave `service_role` para leer el bucket privado `sunat-comprobantes`. |
| `AGE_PUBLIC_KEY` | Clave pública `age1...` (solo cifra, no descifra). |
| `B2_ENDPOINT` | Endpoint S3 de Backblaze B2 (`https://s3.<region>.backblazeb2.com`). |
| `B2_BUCKET` | Nombre del bucket privado exclusivo de Tienda Progreso. |
| `B2_KEY_ID` | `keyID` de la Application Key restringida a ese bucket. |
| `B2_APPLICATION_KEY` | `applicationKey` correspondiente. |
| `BETTERSTACK_HEARTBEAT_URL` | *(Opcional)* URL de heartbeat para alertar si el respaldo diario no se ejecuta. |

---

## 5. Checklist de prueba de restauración real (PostgreSQL 16 local)

Ejecutar esta prueba **antes de salir a producción** y repetirla cada 3–6 meses:

- [ ] Disparar el workflow manualmente (`workflow_dispatch`) y confirmar ejecución en verde.
- [ ] Descargar desde Backblaze B2 `respaldo-YYYY-MM-DD.tar.age` y `respaldo-YYYY-MM-DD.tar.age.sha256`.
- [ ] Verificar el checksum del archivo cifrado:
  ```bash
  sha256sum -c respaldo-YYYY-MM-DD.tar.age.sha256
  ```
- [ ] Descifrar en local usando la clave privada offline y extraer el contenido:
  ```bash
  age -d -i clave-respaldo-progreso.txt -o respaldo.tar respaldo-YYYY-MM-DD.tar.age
  tar -xf respaldo.tar
  sha256sum -c manifest-YYYY-MM-DD.sha256
  ```
- [ ] Levantar un **PostgreSQL 16 desechable** en Docker:
  ```bash
  docker run --rm --name pg-restore-test \
    -e POSTGRES_PASSWORD=prueba \
    -p 5439:5432 -d postgres:16
  ```
- [ ] Crear el esquema y extensiones mínimas si la base está vacía (`pg_trgm`) y restaurar el dump:
  ```bash
  psql "postgres://postgres:prueba@127.0.0.1:5439/postgres" -c "create schema if not exists extensions; create extension if not exists pg_trgm with schema extensions; create schema if not exists progreso;"
  pg_restore --clean --if-exists --no-owner --no-privileges \
    -d "postgres://postgres:prueba@127.0.0.1:5439/postgres" \
    progreso-YYYY-MM-DD.dump
  ```
- [ ] Verificar integridad en la base restaurada:
  - Conteo de filas en `progreso.repuestos`, `progreso.movimientos_stock`, `progreso.ventas`, `progreso.comprobantes` y `progreso.auditoria`.
  - Confirmar RLS habilitado (`select tablename, rowsecurity from pg_tables where schemaname = 'progreso';`).
  - Confirmar triggers activos (`movimientos_stock_inmutable`, `proteger_stock`, `exigir_caja_abierta`).
- [ ] Extraer `comprobantes-YYYY-MM-DD.tar.gz`, abrir al menos **1 XML y 1 CDR `.zip`**, y comprobar que correspondan a una fila real de `progreso.comprobantes`.
- [ ] **Limpiar** los archivos descifrados y detener el contenedor temporal:
  ```bash
  docker stop pg-restore-test
  rm -rf respaldo.tar progreso-*.dump comprobantes-*.tar.gz manifest-*.sha256 comprobantes/
  ```
