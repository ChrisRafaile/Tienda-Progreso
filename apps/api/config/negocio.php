<?php

return [
    // La base guarda instantes en UTC (timestamptz). Esta zona es solo para
    // mostrar fechas y para cortar el día de caja y de reportes.
    'zona_horaria' => 'America/Lima',

    // Contra qué SUNAT se emite. Cualquier otro valor deja todo en pruebas.
    'sunat_ambiente' => env('SUNAT_AMBIENTE') === 'produccion' ? 'produccion' : 'beta',

    // PEM con la clave privada y el certificado. Con él las ventas emiten comprobante.
    'sunat_certificado' => env('SUNAT_CERTIFICADO_RUTA'),

    // Usuario SOL sin el RUC por delante (en beta, el de pruebas). Con usuario y clave se envía.
    'sunat_usuario' => env('SUNAT_SOL_USUARIO'),
    'sunat_clave' => env('SUNAT_SOL_CLAVE'),

    // false donde el hosting corta la CPU al terminar de responder (Cloud Run con cobro por
    // petición): entonces solo envía la tarea de reintentos, dentro de su propia petición.
    'sunat_envio_al_responder' => (bool) env('SUNAT_ENVIO_AL_RESPONDER', true),

    // Bucket privado donde quedan el XML y la constancia. La clave nunca sale de la API.
    'supabase_url' => env('SUPABASE_URL'),
    'supabase_clave' => env('SUPABASE_SERVICE_ROLE_KEY'),

    // Con esta clave el Cron de la base pide los reintentos.
    'tareas_clave' => env('TAREAS_CLAVE'),
];
