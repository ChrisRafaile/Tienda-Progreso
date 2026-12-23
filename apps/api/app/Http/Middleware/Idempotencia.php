<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Un envío con la misma `Idempotency-Key` se hace una sola vez (ADR-07).
 * La clave se guarda en la misma transacción que la escritura: quedan las dos o ninguna, y un
 * envío simultáneo espera en la clave primaria a que termine el primero. Solo se recuerdan
 * las respuestas correctas, así que un envío rechazado se puede corregir y repetir.
 */
class Idempotencia
{
    private const HORAS = 24;

    public function handle(Request $request, Closure $next): Response
    {
        $clave = (string) $request->header('Idempotency-Key');
        abort_unless(strlen($clave) >= 8 && strlen($clave) <= 120, 400, 'Falta la clave de envío (Idempotency-Key).');

        DB::beginTransaction();
        try {
            $respuesta = $this->unaSolaVez($request, $next, [
                'usuario_id' => $request->user()->id,
                'alcance' => $request->method().' '.$request->path(),
                'clave' => $clave,
            ]);
            $respuesta->isSuccessful() ? DB::commit() : DB::rollBack();
        } catch (Throwable $error) {
            DB::rollBack();
            throw $error;
        }

        return $respuesta;
    }

    private function unaSolaVez(Request $request, Closure $next, array $envio): Response
    {
        $tabla = fn () => DB::table('claves_idempotencia');
        $huella = hash('sha256', $request->getContent());

        $tabla()->where('expira_en', '<', now())->delete();
        if (! $tabla()->insertOrIgnore([...$envio, 'huella' => $huella, 'expira_en' => now()->addHours(self::HORAS)])) {
            return $this->repetir($tabla()->where($envio)->first(), $huella);
        }

        $respuesta = $next($request);
        if ($respuesta->isSuccessful()) {
            $tabla()->where($envio)->update([
                'codigo_respuesta' => $respuesta->getStatusCode(),
                'cuerpo_respuesta' => $respuesta->getContent(),
            ]);
        }

        return $respuesta;
    }

    private function repetir(object $previo, string $huella): JsonResponse
    {
        if ($previo->huella !== $huella) {
            return response()->json(['message' => 'Ese envío ya se registró con otros datos. Revisa lo guardado antes de repetirlo.'], 422);
        }

        return JsonResponse::fromJsonString($previo->cuerpo_respuesta, $previo->codigo_respuesta, ['Idempotency-Replayed' => 'true']);
    }
}
