<?php

namespace App\Actions\Tienda;

use Illuminate\Support\Facades\DB;

class VerSeries
{
    /** Los cuatro casilleros de un ambiente, registrados o no. `usada`: ya numeró comprobantes. */
    public function __invoke(string $ambiente): array
    {
        $series = array_fill_keys(array_keys(Casilleros::TODOS), ['serie' => null, 'ultimo_numero' => 0, 'usada' => false]);

        $filas = DB::table('series_comprobante as s')->where('s.ambiente', $ambiente)
            ->select('s.tipo', 's.serie', 's.ultimo_numero')
            ->selectRaw('exists (select 1 from comprobantes c where c.ambiente = s.ambiente and c.tipo = s.tipo and c.serie = s.serie) as usada')
            ->orderBy('s.serie')->get();

        foreach ($filas as $fila) {
            $casillero = Casilleros::de($fila->tipo, $fila->serie);
            if ($casillero !== null) {
                $series[$casillero] = ['serie' => $fila->serie, 'ultimo_numero' => $fila->ultimo_numero, 'usada' => $fila->usada];
            }
        }

        return $series;
    }
}
