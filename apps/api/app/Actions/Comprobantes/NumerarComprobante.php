<?php

namespace App\Actions\Comprobantes;

use App\Actions\Tienda\Casilleros;
use Illuminate\Support\Facades\DB;

/**
 * El siguiente número de una serie. Se llama dentro de la transacción que guarda el comprobante: la
 * fila queda bloqueada hasta el final, así no hay repetidos ni saltos.
 */
class NumerarComprobante
{
    private const NOMBRES = [
        'factura' => 'factura', 'boleta' => 'boleta',
        'nc_factura' => 'nota de crédito de factura', 'nc_boleta' => 'nota de crédito de boleta',
    ];

    /** @return array{ambiente: string, tipo: string, serie: string, numero: int} */
    public function __invoke(string $casillero): array
    {
        [$tipo, $prefijo] = Casilleros::TODOS[$casillero];
        $ambiente = config('negocio.sunat_ambiente');
        $series = DB::table('series_comprobante')->where(['ambiente' => $ambiente, 'tipo' => $tipo]);

        $fila = (clone $series)->where('serie', 'like', "{$prefijo}%")->orderBy('serie')->lockForUpdate()->first();
        abort_unless($fila !== null, 422, 'Falta registrar la serie de '.self::NOMBRES[$casillero].' en «Tienda».');

        $numero = $fila->ultimo_numero + 1;
        $series->where('serie', $fila->serie)->update(['ultimo_numero' => $numero]);

        return ['ambiente' => $ambiente, 'tipo' => $tipo, 'serie' => $fila->serie, 'numero' => $numero];
    }
}
