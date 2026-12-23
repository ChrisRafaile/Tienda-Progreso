# API

Laravel 13 + Greenter. Comandos y convenciones en [`../../CLAUDE.md`](../../CLAUDE.md);
decisiones en [`../../docs/arquitectura.md`](../../docs/arquitectura.md).

Por ahora expone solo `GET /api/vivo`. La base ya tiene migraciones.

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
