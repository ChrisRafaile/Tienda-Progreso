# API

Laravel 13 + Greenter. Comandos y convenciones en [`../../CLAUDE.md`](../../CLAUDE.md);
decisiones en [`../../docs/arquitectura.md`](../../docs/arquitectura.md).

## Rutas

| Ruta | Quién | Qué hace |
|---|---|---|
| `GET /api/vivo` | cualquiera | chequeo de vida |
| `POST /api/sesion` | cualquiera | ingresa y entrega el token |
| `GET` · `DELETE /api/sesion` | con token | quién soy · salir |
| `GET` · `POST /api/usuarios` | admin | listar · crear |
| `PATCH /api/usuarios/{id}` | admin | nombre, rol, contraseña, alta o baja |
| `GET /api/repuestos?q=&pagina=&inactivos=` | con token | buscar y listar (25 por página) |
| `GET /api/repuestos/{id}` · `GET /api/catalogo/opciones` | con token | ficha · marcas y categorías |
| `POST /api/repuestos` · `PATCH /api/repuestos/{id}` | admin, almacenero | alta · edición y baja |
| `GET /api/repuestos?auto_marca=&auto_modelo=&anio=&auto_motor=` | con token | los que le sirven a un auto (se combina con `q`) |
| `GET /api/vehiculos` · `GET /api/repuestos/{id}/compatibilidades` | con token | autos con repuestos · autos de un repuesto |
| `POST /api/repuestos/{id}/compatibilidades` · `DELETE …/{vehiculo}` | admin, almacenero | agregar · quitar |
| `POST /api/repuestos/{id}/ingresos-rapidos` | admin | ingresar sin factura; exige `Idempotency-Key` |
| `GET /api/ingresos-rapidos?pagina=` | admin, almacenero | ingresos por regularizar |
| `POST /api/ingresos-rapidos/{id}/anulacion` | admin | anular con motivo; exige `Idempotency-Key` |
| `GET /api/proveedores?q=&pagina=&inactivos=` · `GET /api/proveedores/{id}` | admin, almacenero | buscar por RUC o nombre · ficha |
| `POST /api/proveedores` · `PATCH /api/proveedores/{id}` | admin, almacenero | alta · edición y baja |
| `GET /api/compras?q=&estado=&pagina=` · `GET /api/compras/{id}` | admin, almacenero | lista · ficha con ingresos pendientes y alertas de precio |
| `POST /api/compras` · `PUT /api/compras/{id}` · `DELETE …/{id}` | admin, almacenero | borrador; crearlo exige `Idempotency-Key` |
| `POST /api/compras/{id}/registro` | admin, almacenero | mueve stock y costo; `regularizar` y `dejar_pendientes`; exige `Idempotency-Key` |
| `POST /api/compras/{id}/anulacion` | admin | anular con motivo; exige `Idempotency-Key` |
| `GET /api/repuestos/{id}/costos?pagina=` | admin, almacenero, contador | compras registradas del repuesto, con costo en soles |
| `GET /api/conteo?pagina=` · `GET /api/repuestos/{id}/conteo` | admin, almacenero | avance y lo que falta · qué hay antes de contar |
| `POST /api/repuestos/{id}/conteo` | admin, almacenero | conteo inicial, una vez; `costo_unitario` solo admin; exige `Idempotency-Key` |
| `GET /api/repuestos/{id}/equivalencias` | con token | sustitutos directos, primero los que tienen stock |
| `POST /api/repuestos/{id}/equivalencias` · `DELETE …/{otro}` | admin, almacenero | enlazar · quitar |

## Primer administrador

```bash
php artisan migrate
php artisan usuario:crear <usuario>     # pide el nombre y la contraseña sin mostrarla
```

## Base de datos

```bash
php artisan migrate                                    # esquema `progreso`
php artisan db:seed --class=DatosDeEjemploSeeder       # datos ficticios; nunca en producción
```

## Pruebas

Necesitan PostgreSQL 16 en `127.0.0.1:5432` con usuario `postgres`, clave `pruebas` y una base
`progreso_test`, que **se borra en cada corrida**. Con otro nombre que no termine en `_test` se
niegan a correr.

```bash
composer test
php artisan migrate:fresh && psql -v ON_ERROR_STOP=1 -f ../../docs/database/pruebas.sql
```

El segundo comando comprueba las reglas que garantiza la base; necesita que `DB_DATABASE` y las
variables `PG*` apunten a `progreso_test`.
