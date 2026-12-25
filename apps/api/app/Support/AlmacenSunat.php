<?php

namespace App\Support;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/** El bucket privado `sunat-comprobantes` de Supabase Storage. */
class AlmacenSunat
{
    private const BUCKET = 'sunat-comprobantes';

    public function configurado(): bool
    {
        return filled(config('negocio.supabase_url')) && filled(config('negocio.supabase_clave'));
    }

    /** Vuelve a subir encima si ya estaba. Devuelve falso si no se pudo: se reintenta después. */
    public function subir(string $ruta, string $contenido, string $tipo): bool
    {
        $clave = config('negocio.supabase_clave');
        $peticion = Http::timeout(20)->withHeaders(['apikey' => $clave, 'x-upsert' => 'true'])->withBody($contenido, $tipo);
        // Las claves antiguas (JWT) van además como token; las nuevas (sb_secret_) solo como apikey.
        if (str_starts_with($clave, 'eyJ')) {
            $peticion->withToken($clave);
        }
        $destino = rtrim(config('negocio.supabase_url'), '/').'/storage/v1/object/'.self::BUCKET."/{$ruta}";

        try {
            $respuesta = $peticion->post($destino);
        } catch (ConnectionException) {
            Log::warning('Sin conexión con el almacenamiento de comprobantes.', ['ruta' => $ruta]);

            return false;
        }
        if ($respuesta->failed()) {
            Log::warning('No se pudo guardar un comprobante.', ['ruta' => $ruta, 'codigo' => $respuesta->status()]);
        }

        return $respuesta->successful();
    }
}
