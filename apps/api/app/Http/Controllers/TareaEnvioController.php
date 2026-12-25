<?php

namespace App\Http\Controllers;

use App\Actions\Comprobantes\EnviarPendientes;
use Illuminate\Http\JsonResponse;

use function Illuminate\Support\defer;

/** Contesta de inmediato y atiende la cola después: quien llama no espera a SUNAT. */
class TareaEnvioController extends Controller
{
    public function __invoke(EnviarPendientes $enviar): JsonResponse
    {
        defer(fn () => $enviar());

        return response()->json(['recibido' => true], 202);
    }
}
