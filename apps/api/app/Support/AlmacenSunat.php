<?php

namespace App\Support;

use Closure;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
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
        $peticion = $this->peticion()->withHeaders(['x-upsert' => 'true'])->withBody($contenido, $tipo);

        return $this->responder($ruta, fn () => $peticion->post($this->direccion(self::BUCKET."/{$ruta}"))) !== null;
    }

    /** Lo ya guardado, o null si no se pudo traer. */
    public function bajar(string $ruta): ?string
    {
        if (! $this->configurado()) {
            return null;
        }
        $direccion = $this->direccion('authenticated/'.self::BUCKET."/{$ruta}");

        return $this->responder($ruta, fn () => $this->peticion()->get($direccion))?->body();
    }

    private function peticion(): PendingRequest
    {
        $clave = config('negocio.supabase_clave');
        $peticion = Http::timeout(20)->withHeaders(['apikey' => $clave]);

        // Las claves antiguas (JWT) van además como token; las nuevas (sb_secret_) solo como apikey.
        return str_starts_with($clave, 'eyJ') ? $peticion->withToken($clave) : $peticion;
    }

    private function direccion(string $objeto): string
    {
        return rtrim(config('negocio.supabase_url'), '/')."/storage/v1/object/{$objeto}";
    }

    /** @param Closure(): Response $pedir */
    private function responder(string $ruta, Closure $pedir): ?Response
    {
        try {
            $respuesta = $pedir();
        } catch (ConnectionException) {
            Log::warning('Sin conexión con el almacenamiento de comprobantes.', ['ruta' => $ruta]);

            return null;
        }
        if ($respuesta->failed()) {
            Log::warning('El almacenamiento de comprobantes respondió con error.', ['ruta' => $ruta, 'codigo' => $respuesta->status()]);

            return null;
        }

        return $respuesta;
    }
}
