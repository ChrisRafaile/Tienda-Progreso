<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Estado del servicio para Better Stack. La ventana de vigilancia (07:00 a 23:00,
 * hora de Lima) se configura en el monitor: el endpoint responde a cualquier hora.
 */
class VivoController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $baseViva = $this->baseResponde();

        return response()
            ->json([
                'ok' => $baseViva,
                'base' => $baseViva,
                'hora' => now(config('negocio.zona_horaria'))->toIso8601String(),
            ], $baseViva ? 200 : 503)
            ->header('Cache-Control', 'no-store');
    }

    private function baseResponde(): bool
    {
        try {
            DB::select('select 1');

            return true;
        } catch (Throwable $e) {
            report($e);

            return false;
        }
    }
}
