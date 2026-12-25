<?php

namespace App\Actions\Ventas;

use App\Actions\Comprobantes\EmitirComprobante;
use App\Actions\Comprobantes\EnviarComprobante;
use App\Enums\Rol;
use App\Models\Auditoria;
use App\Models\MovimientoStock;
use App\Models\Repuesto;
use App\Models\SesionCaja;
use App\Models\Usuario;
use App\Models\Venta;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

use function Illuminate\Support\defer;

/** Cobra en la caja abierta, saca la mercadería del stock y emite el comprobante: todo o nada. */
class RegistrarVenta
{
    public function __construct(
        private readonly ComprobarLineas $comprobar,
        private readonly CalcularVenta $calcular,
        private readonly EmitirComprobante $emitir,
        private readonly EnviarComprobante $enviar,
    ) {}

    /** @return array{Venta, string} la venta y el vuelto */
    public function __invoke(array $datos, Usuario $autor): array
    {
        return DB::transaction(function () use ($datos, $autor) {
            // Compartido: se cobra a la vez, pero el cierre espera a que las ventas terminen.
            $caja = SesionCaja::whereNull('cerrada_en')->sharedLock()->first();
            abort_unless($caja !== null, 422, 'No hay caja abierta: ábrela antes de cobrar.');
            $lineas = array_values($datos['lineas']);
            $repuestos = Repuesto::bloquearVarios(array_column($lineas, 'repuesto_id'));
            ($this->comprobar)($lineas, $repuestos);
            $cuenta = ($this->calcular)($this->porCalcular($lineas, $repuestos), $datos['pagos'], $autor->rol === Rol::Admin);

            $venta = Venta::create([
                ...$cuenta['cabecera'], 'sesion_caja_id' => $caja->id, 'vendedor_id' => $autor->id,
                'cliente_id' => $datos['cliente_id'] ?? null,
            ]);
            foreach ($lineas as $i => $linea) {
                $this->sacar($venta, $repuestos[$linea['repuesto_id']], [...$linea, ...$cuenta['lineas'][$i]]);
            }
            $venta->pagos()->createMany($cuenta['pagos']);
            Auditoria::registrar('venta.registrada', 'venta', $venta->id, $autor->id, [
                'total' => $cuenta['cabecera']['total'], 'redondeo' => $cuenta['cabecera']['redondeo'],
                'rebajas' => array_column($cuenta['lineas'], 'descuento'),
            ]);

            $comprobante = ($this->emitir)($venta->refresh(), $datos['comprobante'] ?? 'boleta');
            // SUNAT no frena la venta: el primer envío sale después de responder al mostrador.
            if ($comprobante !== null) {
                defer(fn () => ($this->enviar)($comprobante->id));
            }

            return [$venta, $cuenta['vuelto']];
        });
    }

    private function porCalcular(array $lineas, Collection $repuestos): array
    {
        return array_map(fn (array $linea) => [
            'cantidad' => $linea['cantidad'],
            'precio' => $repuestos[$linea['repuesto_id']]->precio_venta,
            'descuento' => $linea['descuento'] ?? 0,
            'afectacion' => $repuestos[$linea['repuesto_id']]->afectacion_igv,
        ], $lineas);
    }

    private function sacar(Venta $venta, Repuesto $repuesto, array $linea): void
    {
        $detalle = $venta->detalles()->create([
            'repuesto_id' => $repuesto->id, 'descripcion' => $repuesto->nombre, 'cantidad' => $linea['cantidad'],
            'precio_unitario' => $repuesto->precio_venta, 'descuento' => $linea['descuento'],
            'afectacion_igv' => $repuesto->afectacion_igv, 'total' => $linea['total'],
            'costo_unitario' => $repuesto->costo_promedio,
        ]);
        MovimientoStock::create([
            'repuesto_id' => $repuesto->id, 'tipo' => 'venta', 'cantidad' => "-{$detalle->cantidad}",
            'costo_unitario' => $repuesto->costo_promedio, 'venta_detalle_id' => $detalle->id,
            'motivo' => "Venta n.° {$venta->id}", 'usuario_id' => $venta->vendedor_id,
        ]);
    }
}
