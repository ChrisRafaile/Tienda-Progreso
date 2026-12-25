<?php

namespace App\Actions\Comprobantes;

use App\Actions\Tienda\Casilleros;
use App\Models\Cliente;
use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use App\Models\Venta;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Numera y firma el comprobante de una venta. Se llama dentro de la transacción que la registra:
 * si algo falla no queda ni venta ni número gastado.
 */
class EmitirComprobante
{
    /** Hasta este importe, una boleta no pide datos del comprador. */
    private const BOLETA_SIN_DATOS = '700';

    public function __construct(private readonly ArmarDocumento $armar, private readonly FirmarXml $firmar) {}

    /** `$clase`: boleta o factura. Devuelve null si esta instalación todavía no emite. */
    public function __invoke(Venta $venta, string $clase): ?Comprobante
    {
        if (! $this->emite()) {
            $this->exigir($clase === 'boleta', 'comprobante', 'La facturación no está configurada.');

            return null;
        }
        $cliente = $venta->cliente_id ? Cliente::findOrFail($venta->cliente_id) : null;
        $this->comprobarComprador($clase, $cliente, $venta->total);
        $tienda = ConfiguracionEmpresa::find(1);
        abort_unless($tienda !== null, 422, 'Faltan los datos de la tienda: el administrador los carga en «Tienda».');

        $comprobante = new Comprobante([
            'venta_id' => $venta->id, ...$this->numerar($clase), 'emitido_en' => now(),
            ...$this->comprador($cliente),
            ...$venta->only(['op_gravada', 'op_exonerada', 'op_inafecta', 'igv', 'total']),
        ]);
        [$xml, $resumen] = ($this->firmar)(($this->armar)($comprobante, $venta, $tienda));
        $comprobante->fill(['xml_firmado' => $xml, 'hash_firma' => $resumen])->save();

        return $comprobante;
    }

    /** En producción no se cobra nada que no se pueda emitir; en pruebas, solo con certificado. */
    private function emite(): bool
    {
        return config('negocio.sunat_ambiente') === 'produccion' || filled(config('negocio.sunat_certificado'));
    }

    private function comprobarComprador(string $clase, ?Cliente $cliente, string $total): void
    {
        if ($clase === 'factura') {
            $this->exigir($cliente?->tipo_documento === '6', 'cliente_id', 'La factura necesita un cliente con RUC.');

            return;
        }
        $this->exigir(
            $cliente !== null || ! BigDecimal::of($total)->isGreaterThan(self::BOLETA_SIN_DATOS),
            'cliente_id', 'Una boleta de más de S/ '.self::BOLETA_SIN_DATOS.' lleva los datos del comprador.',
        );
    }

    /** Catálogo 06: el '0' es una venta sin documento del comprador. */
    private function comprador(?Cliente $cliente): array
    {
        return [
            'cliente_tipo_documento' => $cliente->tipo_documento ?? '0',
            'cliente_documento' => $cliente?->numero_documento,
            'cliente_nombre' => $cliente->nombre ?? 'CLIENTES VARIOS',
            'cliente_direccion' => $cliente?->direccion,
        ];
    }

    /** La fila de la serie queda bloqueada hasta el final de la venta: ni repetidos ni saltos. */
    private function numerar(string $clase): array
    {
        [$tipo, $prefijo] = Casilleros::TODOS[$clase];
        $ambiente = config('negocio.sunat_ambiente');
        $series = DB::table('series_comprobante')->where(['ambiente' => $ambiente, 'tipo' => $tipo]);

        $fila = (clone $series)->where('serie', 'like', "{$prefijo}%")->orderBy('serie')->lockForUpdate()->first();
        abort_unless($fila !== null, 422, "Falta registrar la serie de {$clase} en «Tienda».");

        $numero = $fila->ultimo_numero + 1;
        $series->where('serie', $fila->serie)->update(['ultimo_numero' => $numero]);

        return ['ambiente' => $ambiente, 'tipo' => $tipo, 'serie' => $fila->serie, 'numero' => $numero];
    }

    private function exigir(bool $cumple, string $campo, string $mensaje): void
    {
        if (! $cumple) {
            throw ValidationException::withMessages([$campo => $mensaje]);
        }
    }
}
