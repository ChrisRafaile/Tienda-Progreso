<?php

namespace App\Actions\Tienda;

use App\Models\Auditoria;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class GuardarSeries
{
    public function __construct(private VerSeries $ver) {}

    /** Guarda los casilleros que llegan. Una serie que ya numeró comprobantes no se toca. */
    public function __invoke(string $ambiente, array $casilleros, int $autorId): array
    {
        return DB::transaction(function () use ($ambiente, $casilleros, $autorId) {
            // La emisión bloqueará estas mismas filas; lo usado se lee después de tenerlas.
            DB::table('series_comprobante')->where('ambiente', $ambiente)->lockForUpdate()->get();
            $antes = ($this->ver)($ambiente);

            foreach ($casilleros as $casillero => $nueva) {
                $this->reemplazar($ambiente, $casillero, $antes[$casillero], $nueva, $autorId);
            }

            return ($this->ver)($ambiente);
        });
    }

    private function reemplazar(string $ambiente, string $casillero, array $antes, array $nueva, int $autorId): void
    {
        $numero = (int) $nueva['ultimo_numero'];
        if ($antes['serie'] === $nueva['serie'] && $antes['ultimo_numero'] === $numero) {
            return;
        }
        if ($antes['usada']) {
            throw ValidationException::withMessages(["{$casillero}.serie" => 'Esta serie ya tiene comprobantes: no se puede cambiar.']);
        }

        $tipo = Casilleros::TODOS[$casillero][0];
        DB::table('series_comprobante')->where(['ambiente' => $ambiente, 'tipo' => $tipo, 'serie' => $antes['serie']])->delete();
        $fila = ['ambiente' => $ambiente, 'tipo' => $tipo, 'serie' => $nueva['serie'], 'ultimo_numero' => $numero];
        DB::table('series_comprobante')->insert($fila);
        Auditoria::registrar('serie.guardada', 'serie', null, $autorId, $fila);
    }
}
