<?php

namespace App\Http\Controllers;

use App\Actions\Comprobantes\EnviarPendientes;
use Illuminate\Http\JsonResponse;

use function Illuminate\Support\defer;

/**
 * Contesta de inmediato y atiende la cola después: quien llama no espera a SUNAT. Donde el hosting
 * corta la CPU al responder, la atiende antes de contestar.
 */
class TareaEnvioController extends Controller
{
    /** Holgado para los 90 s que espera el Cron y los 300 s por petición de Cloud Run. */
    private const SEGUNDOS = 45;

    public function __invoke(EnviarPendientes $enviar): JsonResponse
    {
        if (! config('negocio.sunat_envio_al_responder')) {
            return response()->json(['atendidos' => $enviar(segundos: self::SEGUNDOS)]);
        }
        defer(fn () => $enviar());

        return response()->json(['recibido' => true], 202);
    }
}
