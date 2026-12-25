<?php

namespace App\Actions\Comprobantes;

use App\Actions\Ventas\CalcularVenta;
use App\Actions\Ventas\ReingresarVendido;
use App\Models\Auditoria;
use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use App\Models\MovimientoCaja;
use App\Models\NotaCreditoDetalle;
use App\Models\Repuesto;
use App\Models\SesionCaja;
use App\Models\Venta;
use Brick\Math\BigDecimal;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

use function Illuminate\Support\defer;

/**
 * Corrige una boleta o factura: numera y firma la nota, devuelve la mercadería y el dinero, todo o
 * nada. Devolver todo con la caja de la venta abierta es anularla; en los demás casos el efectivo
 * sale de la caja que esté abierta ahora.
 */
class EmitirNotaCredito
{
    public function __construct(
        private readonly CalcularDevolucion $calcular,
        private readonly CalcularVenta $cuentas,
        private readonly NumerarComprobante $numerar,
        private readonly ArmarDocumento $armar,
        private readonly FirmarXml $firmar,
        private readonly ReingresarVendido $reingresar,
        private readonly EnviarComprobante $enviar,
    ) {}

    /** @param array{lineas: array, motivo: string, devolucion_medio?: ?string} $datos */
    public function __invoke(Venta $venta, array $datos, int $autorId): Comprobante
    {
        return DB::transaction(function () use ($venta, $datos, $autorId) {
            // Una nota a la vez por venta: la siguiente ve lo que ya devolvió esta.
            $venta = Venta::lockForUpdate()->findOrFail($venta->id);
            $original = $this->corregible($venta);
            $lineas = ($this->calcular)($venta->detalles->keyBy('id'), $datos['lineas'], $this->devuelto($original));
            $todo = count($lineas) === $venta->detalles->count() && collect($lineas)->every('completa');
            // Compartido y antes que el stock, como al cobrar: el cierre espera a que termine.
            $caja = SesionCaja::whereNull('cerrada_en')->sharedLock()->first();
            $anula = $todo && $caja?->id === $venta->sesion_caja_id;

            $nota = $this->guardar($original, $lineas, [
                'motivo_nc' => $anula ? '01' : ($todo ? '06' : '07'), 'motivo_texto' => $datos['motivo'],
                'devolucion_medio' => $anula ? null : $this->medio($datos),
                'devolucion_caja_id' => $anula ? null : $caja?->id,
            ]);
            $this->devolverStock($nota, $lineas, $anula, $autorId);
            if ($anula) {
                $venta->update(['estado' => 'anulada', 'anulada_en' => now(), 'anulada_motivo' => $datos['motivo']]);
            } elseif ($nota->devolucion_medio === 'efectivo') {
                $this->egreso($nota, $caja, $autorId);
            }
            Auditoria::registrar('nota_credito.emitida', 'comprobante', $nota->id, $autorId, [
                'venta' => $venta->id, 'total' => $nota->total, 'motivo' => $datos['motivo'], 'medio' => $nota->devolucion_medio,
            ]);
            // Como la venta: el envío sale después de responder.
            defer(fn () => ($this->enviar)($nota->id));

            return $nota;
        });
    }

    private function corregible(Venta $venta): Comprobante
    {
        abort_unless(filled(config('negocio.sunat_certificado')), 422, 'La facturación no está configurada.');
        abort_unless($venta->estado === 'completada', 422, 'Esa venta ya está anulada.');
        $original = $venta->comprobante;
        abort_if($original === null, 422, 'Esta venta no tiene comprobante: se anula desde la venta.');
        abort_if($original->estado_sunat === 'rechazado', 422, 'SUNAT rechazó ese comprobante: no hay qué corregir; anula la venta.');
        abort_unless($original->ambiente === config('negocio.sunat_ambiente'), 422, 'Ese comprobante es de otro ambiente de SUNAT.');

        return $original;
    }

    /** Lo que ya devolvieron otras notas, por línea. */
    private function devuelto(Comprobante $original): Collection
    {
        return NotaCreditoDetalle::whereIn('comprobante_id', $original->notas()->select('id'))
            ->groupBy('venta_detalle_id')->selectRaw('venta_detalle_id, sum(cantidad) as cantidad, sum(total) as total')
            ->get()->keyBy('venta_detalle_id');
    }

    private function medio(array $datos): string
    {
        return $datos['devolucion_medio']
            ?? throw ValidationException::withMessages(['devolucion_medio' => 'Indica cómo se devuelve el dinero.']);
    }

    private function guardar(Comprobante $original, array $lineas, array $datos): Comprobante
    {
        $importes = $this->cuentas->bases(array_map(fn (array $l) => [
            'total' => BigDecimal::of($l['total']), 'afectacion' => $l['detalle']->afectacion_igv,
        ], $lineas));

        $nota = Comprobante::create([
            'venta_id' => $original->venta_id, ...($this->numerar)($original->tipo === '01' ? 'nc_factura' : 'nc_boleta'),
            'referencia_id' => $original->id, 'emitido_en' => now(), ...$datos, ...$importes,
            ...$original->only(['cliente_tipo_documento', 'cliente_documento', 'cliente_nombre', 'cliente_direccion']),
        ]);
        $nota->detallesNota()->createMany(array_map(fn (array $l) => [
            'venta_detalle_id' => $l['detalle']->id, 'cantidad' => $l['cantidad'], 'total' => $l['total'],
        ], $lineas));

        $tienda = ConfiguracionEmpresa::findOrFail(1);
        [$xml, $resumen] = ($this->firmar)(($this->armar)($nota, $tienda));
        $nota->update(['xml_firmado' => $xml, 'hash_firma' => $resumen]);

        return $nota;
    }

    private function devolverStock(Comprobante $nota, array $lineas, bool $anula, int $autorId): void
    {
        $repuestos = Repuesto::bloquearVarios(array_map(fn (array $l) => $l['detalle']->repuesto_id, $lineas));
        foreach ($lineas as $linea) {
            ($this->reingresar)($linea['detalle'], $repuestos[$linea['detalle']->repuesto_id], [
                'tipo' => $anula ? 'anulacion_venta' : 'devolucion', 'cantidad' => $linea['cantidad'],
                'motivo' => $nota->motivo_texto, 'usuario_id' => $autorId, 'comprobante_id' => $nota->id,
            ]);
        }
    }

    private function egreso(Comprobante $nota, ?SesionCaja $caja, int $autorId): void
    {
        abort_unless($caja !== null, 422, 'Abre la caja para devolver efectivo.');

        MovimientoCaja::create([
            'sesion_caja_id' => $caja->id, 'tipo' => 'egreso', 'monto' => $nota->aDevolver(), 'usuario_id' => $autorId,
            'motivo' => "Devolución: nota de crédito {$nota->serie}-{$nota->numero} (venta n.° {$nota->venta_id})",
        ]);
    }
}
