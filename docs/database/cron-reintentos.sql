-- PENDIENTE DE APLICAR. Solo Supabase (SQL Editor); no es una migración.
--
-- Reintenta los envíos a SUNAT: cada hora, de 07:00 a 23:00 de Lima (12:00 a 04:00 UTC), la base
-- mira si hay algo pendiente y solo entonces llama a la API. Sin pendientes no sale ninguna llamada.
--
-- Antes de aplicarlo:
-- 1. Las migraciones de la API ya aplicadas (crean progreso.hay_comprobantes_por_atender).
-- 2. En la API, la variable TAREAS_CLAVE con una clave aleatoria: openssl rand -hex 32
-- 3. La dirección y esa clave guardadas en Vault desde el SQL Editor. Nunca en este archivo:
--    select vault.create_secret('https://<api>/api/tareas/enviar-comprobantes', 'tareas_url');
--    select vault.create_secret('<la misma clave de TAREAS_CLAVE>', 'tareas_clave');

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
create extension if not exists pg_net with schema extensions;

-- Volver a ejecutarlo reemplaza la tarea del mismo nombre.
select cron.schedule(
  'enviar-comprobantes',
  '0 0-4,12-23 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'tareas_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tareas_clave')
    ),
    -- Holgado: la API puede tener que arrancar, y en Cloud Run envía antes de contestar.
    timeout_milliseconds := 90000
  )
  where progreso.hay_comprobantes_por_atender();
  $$
);

-- Comprobar:  select status, return_message from cron.job_run_details order by start_time desc limit 5;
--             select status_code, error_msg from net._http_response order by created desc limit 5;
-- Quitar:     select cron.unschedule('enviar-comprobantes');
