# La misma imagen sirve en Cloud Run, en una VM o en cualquier hosting de contenedores.
FROM dunglas/frankenphp:1.14-php8.3-bookworm AS base
RUN install-php-extensions intl opcache pdo_pgsql soap zip \
    && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
WORKDIR /app

FROM base AS dependencias
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY . .
RUN COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --prefer-dist --no-interaction --no-progress --optimize-autoloader \
    && php artisan route:cache && php artisan view:cache

FROM base
ENV PORT=8080 APP_ENV=production APP_DEBUG=false LOG_CHANNEL=stderr LOG_LEVEL=info
COPY --from=dependencias --chown=www-data:www-data /app /app
# Sin root ni permisos especiales: el puerto es mayor que 1024.
RUN setcap -r /usr/local/bin/frankenphp && chown -R www-data:www-data /config /data
USER www-data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=8s --start-period=20s \
    CMD curl -fsS "http://127.0.0.1:${PORT}/api/vivo" || exit 1
ENTRYPOINT ["/app/docker/arranque.sh"]
CMD ["frankenphp", "run", "--config", "/app/docker/Caddyfile"]
