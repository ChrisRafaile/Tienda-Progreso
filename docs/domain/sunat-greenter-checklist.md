# Checklist SUNAT + Greenter — Tienda Progreso

> **Alcance:** Solo venta de repuestos automotrices físicos (Av. Los Héroes N° 413, San Juan de Miraflores, Lima, Perú). No incluye taller ni mano de obra.  
> **Seguridad:** Repositorio público. Nunca subir certificados reales (`.pfx`/`.pem`), claves SOL, tokens ni RUCs privados. Para desarrollo y pruebas usar únicamente el entorno **Beta** de SUNAT (`SunatEndpoints::FE_BETA`).

---

## 1. Flujo completo con Greenter (Laravel)

### Configuración base (`See`)
- Instanciar `Greenter\See` con:
  - Certificado digital en formato `.pem` (llave privada + certificado público) cargado desde secreto de entorno (`SUNAT_CERTIFICADO_RUTA` y `SUNAT_CERTIFICADO_CLAVE`).
  - Credenciales SOL (`SUNAT_RUC`, `SUNAT_SOL_USUARIO`, `SUNAT_SOL_CLAVE`) desde variables de entorno. En producción usar un **usuario SOL secundario** con permisos mínimos de facturación electrónica.
  - Endpoint según `SUNAT_AMBIENTE`: `FE_BETA` (`beta`) o `FE_PRODUCCION` (`produccion`).
- Verificar extensiones PHP en el contenedor (Render): `soap`, `dom`, `xml`, `xmlwriter`, `zip`, `openssl`, `curl`, `mbstring`.

### Documentos y flujos operativos

| Documento / Proceso | Código SUNAT | Serie ejemplo | Clase Greenter | Tipo de envío |
| --- | --- | --- | --- | --- |
| Factura electrónica | `01` | `F001` | `Invoice` | Síncrono (`send`) |
| Boleta de venta electrónica | `03` | `B001` | `Invoice` | **MVP:** individual (`send`) · *contingencia/futuro:* `RC` |
| Nota de crédito (Factura) | `07` | `FC01` | `Note` | Síncrono (`send`) |
| Nota de crédito (Boleta) | `07` | `BC01` | `Note` | **MVP:** individual (`send`) · *contingencia/futuro:* `RC` |
| Resumen Diario de Boletas | `RC` | `RC-YYYYMMDD-#` | `Summary` | *Contingencia / fase futura* (`send` → `ticket` → `getStatus`) |
| Comunicación de Baja (Facturas) | `RA` | `RA-YYYYMMDD-#` | `Voided` | Asíncrono (`send` → `ticket` → `getStatus`) |

#### Paso a paso por operación
1. **Factura (`01`, `F001`)**
   - Emitir con datos completos del cliente (`RUC` válido + razón social).
   - Generar XML firmado, guardar `DigestValue` (hash para QR) y enviar con `$see->send($invoice)`.
   - Al recibir CDR aceptado, almacenar `xml`, `cdr.zip` y PDF en el bucket privado `sunat-comprobantes`.
2. **Boleta (`03`, `B001`)**
   - **En el MVP las boletas se envían una por una a SUNAT** (Decisión 7 del esquema aprobado).
   - Si el total **supera S/ 700.00**, es obligatorio identificar al comprador (DNI, CE, pasaporte o RUC).
3. **Nota de crédito (`07`, `FC01` / `BC01`)**
   - Referenciar siempre el comprobante afectado (`tipDocAfectado`, `numDocAfectado`) y el motivo del Catálogo 09 (ej. `01` Anulación de la operación, `06` Devolución total, `07` Devolución por ítem).
   - La serie debe corresponder al tipo de comprobante modificado (`FC01` → facturas, `BC01` → boletas).
   - Si anula/devuelve mercadería, registrar también el reingreso correspondiente en inventario (no mezclar con taller).
4. **Resumen Diario (`RC-YYYYMMDD-#`) — *contingencia / fase futura***
   - **No forma parte del MVP** (las boletas se envían individualmente). Queda documentado como respaldo para contingencia o baja masiva de boletas en una fase futura.
   - Agrupa boletas y notas de crédito vinculadas a boletas emitidas en una misma fecha.
   - `estado` por ítem: `1` (Adicionar), `2` (Modificar), `3` (Anulado / baja de boleta).
   - Guardar el `ticket` devuelto y consultar con `$see->getStatus($ticket)` hasta obtener CDR definitivo (`statusCode = 0`).
5. **Comunicación de Baja (`RA-YYYYMMDD-#`)**
   - Aplica a **facturas** y notas vinculadas a facturas (las boletas se dan de baja vía Resumen Diario con `estado = 3`).
   - Guardar `ticket` y consultar con `$see->getStatus($ticket)` hasta recibir el CDR de confirmación; al confirmarse, marcar el comprobante en estado **`baja`**.

### Estados del comprobante y lectura de CDR
- Estados estándar en BD/API (español minúsculas): **`pendiente`**, **`enviado`**, **`aceptado`**, **`observado`**, **`rechazado`**, **`baja`**.
- El CDR llega en formato `.zip` conteniendo un XML `ApplicationResponse`.
- Campos clave a persistir: `cdr_codigo`, `cdr_descripcion`, observaciones, `respondido_en`.
- Rango de códigos `ResponseCode`:
  - **`0`**: Aceptado sin observaciones → estado **`aceptado`**.
  - **`4000+`**: Aceptado **con observaciones** → estado **`observado`** (es válido fiscalmente, pero revisar advertencias para corregir futuros envíos).
  - **`0100–1999`**: Excepciones / errores de servicio o validación previa → evaluar código específico (ej. `0100–0135` suelen ser transitorios; `1033` indica comprobante previamente informado).
  - **`2000–3999`**: **Rechazo definitivo** → estado **`rechazado`** (el comprobante no es válido tributariamente; corregir datos y emitir con número nuevo según corresponda).
  - **Baja confirmada (`RA`):** estado **`baja`** (cuando la Comunicación de Baja recibe CDR de aceptación).

---

## 2. Validaciones obligatorias en Perú

- **Tipos de documento del cliente (Catálogo 06):**
  - `6` — **RUC**: 11 dígitos numéricos, prefijos válidos (`10`, `20`, `15`, `17`) y validación de dígito verificador (**módulo 11**). Obligatorio para Factura (`01`).
  - `1` — **DNI**: exactamente 8 dígitos numéricos.
  - `0` — **Sin documento (`00000000`)**: solo permitido en Boleta (`03`) con importe total **hasta S/ 700.00**.
- **IGV 18% (Catálogo 07):**
  - Operación gravada onerosa: `tipAfeIgv = '10'`, `porcentajeIgv = 18.00`.
  - Consistencia matemática por ítem:
    - `mtoValorVenta = round(cantidad * mtoValorUnitario, 2)`
    - `igv = round(mtoValorVenta * 0.18, 2)`
    - `mtoPrecioUnitario = round(mtoValorUnitario * 1.18, 6+)` (enviar suficiente precisión decimal para evitar descuadres de redondeo SUNAT).
  - Totales: `mtoOperGravadas + mtoIGV = mtoImpVenta` (tolerancia máxima permitida por validación SUNAT).
- **Series y correlativos:**
  - Formato alfanumérico de 4 caracteres: `F001`, `B001`, `FC01`, `BC01`.
  - Correlativo entero secuencial (máximo 8 dígitos), **sin duplicados ni saltos** por serie.
  - En PostgreSQL (Supabase), asignar el correlativo dentro de una transacción con bloqueo de fila (`SELECT ... FOR UPDATE` sobre la tabla de series).
- **Moneda y unidades:**
  - Moneda: `PEN` (Soles).
  - Unidad de medida (Catálogo 03): `NIU` (unidad física de repuesto). No usar `ZZ` (servicios) porque el sistema no gestiona mano de obra.
  - Ubigeo emisor: `150133` (San Juan de Miraflores, Lima, Lima — confirmar contra padrón oficial al dar de alta el establecimiento).
- **Plazos de envío (referencia normativa SUNAT vigente):**
  - **Facturas y notas vinculadas:** hasta **3 días calendario** contados desde el día siguiente a la fecha de emisión.
  - **Boletas y notas vinculadas, enviadas una por una:** hasta **5 días calendario** contados desde el día siguiente a la fecha de emisión; pasado ese plazo solo pueden ir en Resumen Diario (R.S. 114-2019/SUNAT).
  - **Resumen Diario:** hasta **7 días calendario** siguientes a la fecha de emisión.
  - **Comunicación de Baja:** hasta **7 días calendario** contados desde el día siguiente de recibido el CDR aceptado. Solo para comprobantes no entregados al cliente: en mostrador se corrige con nota de crédito.
  - *Recomendación:* enviar facturas en línea al momento de la venta y ejecutar el resumen/verificación de pendientes el mismo día antes del cierre de caja.

---

## 3. Certificado Digital Tributario (CDT) gratuito de SUNAT

### Qué verificar antes y después de solicitarlo
1. **Requisitos de elegibilidad:** revisar que el RUC esté activo y con domicilio fiscal habido, y que los ingresos anuales no superen el límite UIT vigente para el CDT gratuito de SUNAT.
2. **Solicitud:** tramitar desde **SUNAT Operaciones en Línea (Clave SOL)** → *Empresas* → *Comprobantes de Pago* → *Certificado Digital Tributario*.
3. **Descarga y formato:**
   - El certificado se descarga protegido por contraseña (`.pfx` / `.p12`).
   - Convertir a `.pem` (certificado + llave privada) con OpenSSL si se requiere para Greenter:
     ```bash
     openssl pkcs12 -in certificado.pfx -out certificado.pem -nodes
     ```
   - Validar que el **RUC/CN del titular** coincida con el RUC emisor de la tienda y verificar fecha de expiración (`notAfter`).
4. **Resguardo y operación:**
   - **Nunca** subir `.pfx`, `.p12` ni `.pem` al repositorio Git (añadir patrones a `.gitignore`).
   - Guardar el contenido en base64 y la contraseña únicamente en los secretos de entorno de **Render** (y backup cifrado offline).
   - Configurar alerta operativa **60 y 30 días antes** del vencimiento (la vigencia típica del CDT es de 3 años).
5. **Usuario SOL secundario:** crear un usuario específico para emisión electrónica y revocarlo/rotarlo si cambia el personal administrador.

---

## 4. Estrategia de reintentos y manejo de errores offline (futura Tauri 2.0 + SQLite)

### Cola local persistente (`outbox_comprobantes` en SQLite)
Cada comprobante emitido offline se guarda inmediatamente con:
- `idempotency_key` (UUID v4) para evitar envíos duplicados al backend Laravel.
- `serie`, `correlativo`, `tipo_doc`, `fecha_emision`, `payload_json`, `xml_local` (si aplica).
- `estado_cola`: `pendiente`, `enviado`, `aceptado`, `observado`, `rechazado`, `baja` (estados de comprobante) y estados técnicos locales de cola (`enviando`, `esperando_ticket`, `error_reintentable`).
- `ticket`, `intentos`, `proximo_reintento_at`, `ultimo_codigo_sunat`, `ultimo_error`.

### Reglas de reintento (backoff exponencial + jitter)
| Tipo de fallo | Acción |
| --- | --- |
| Sin red / timeout / HTTP `5xx` / SOAP Fault / SUNAT `0100–0135` | Marcar `error_reintentable` (manteniendo comprobante `pendiente`). Reintentar con backoff (30 s, 2 min, 10 min, 30 min, 1 h) + jitter aleatorio. |
| Ticket en proceso (`statusCode = 98` o `0127`) | Mantener `esperando_ticket` (comprobante `enviado`) y consultar `getStatus($ticket)` con backoff hasta obtener respuesta final. |
| Comprobante duplicado (`1033`) | **No re-emitir**. Consultar estado/CDR existente o marcar para conciliación manual. |
| Rechazo definitivo (`2000–3999`) | Marcar **`rechazado`**. **No reintentar** el mismo payload automáticamente; alertar al operador para revisión. |

### Seguridad de correlativos en modo offline
- Si en el futuro existen múltiples terminales (caja web + app Tauri 2.0), asignar **series distintas por punto de venta** (ej. `B001`/`F001` caja principal, `B002`/`F002` terminal secundaria) para eliminar colisiones de correlativos sin conexión.
- Sincronizar en orden **FIFO por serie y fecha de emisión** (emitir primero los comprobantes base antes que cualquier nota de crédito que los referencie).
- Mostrar alerta visible en caja cuando un comprobante lleve más de **24 h** (facturas) o **72 h** (boletas) sin CDR aceptado, para no vencer los plazos de SUNAT.

---

## 5. Checklist rápido antes de pasar a Producción

- [ ] Pruebas exitosas en **Beta** de: factura, boleta (envío individual), nota de crédito (`FC01` y `BC01`) y comunicación de baja (`RA`). *(Resumen Diario `RC` solo si se habilita en fase futura/contingencia.)*
- [ ] Lectura y guardado de XML + CDR zip + PDF verificados en bucket privado `sunat-comprobantes`.
- [ ] Validación de RUC (módulo 11), DNI (8 dígitos) y regla de boleta > S/ 700 probada con casos borde.
- [ ] CDT real cargado solo en variables de entorno de Render (`SUNAT_CERTIFICADO_RUTA`, `SUNAT_CERTIFICADO_CLAVE`), ausente en Git.
- [ ] Usuario SOL secundario configurado en producción (`SUNAT_AMBIENTE=produccion`).
- [ ] Correlativos iniciales de producción confirmados antes del primer comprobante real.
