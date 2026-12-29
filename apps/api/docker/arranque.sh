#!/bin/sh
# La configuración se guarda al arrancar y no al construir: las variables las pone cada hosting.
set -e
php artisan config:cache --quiet
exec "$@"
