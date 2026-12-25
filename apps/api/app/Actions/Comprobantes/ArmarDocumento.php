<?php

namespace App\Actions\Comprobantes;

use App\Actions\Ventas\CalcularVenta;
use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use App\Models\Venta;
use App\Models\VentaDetalle;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Greenter\Model\Client\Client;
use Greenter\Model\Company\Address;
use Greenter\Model\Company\Company;
use Greenter\Model\Sale\FormaPagos\FormaPagoContado;
use Greenter\Model\Sale\Invoice;
use Greenter\Model\Sale\Legend;
use Greenter\Model\Sale\SaleDetail;
use NumberFormatter;

/**
 * La boleta o factura como la pide Greenter. La librería trabaja con float: solo se convierten
 * cifras ya cuadradas con decimales exactos, al entregárselas.
 */
class ArmarDocumento
{
    public function __invoke(Comprobante $comprobante, Venta $venta, ConfiguracionEmpresa $tienda): Invoice
    {
        $lineas = $venta->detalles()->with('repuesto:id,sku')->get()->map($this->linea(...))->all();
        $hora = $comprobante->emitido_en->copy()->setTimezone(config('negocio.zona_horaria'));

        $documento = (new Invoice)
            ->setUblVersion('2.1')->setTipoOperacion('0101')->setTipoMoneda('PEN')
            ->setTipoDoc($comprobante->tipo)->setSerie($comprobante->serie)->setCorrelativo((string) $comprobante->numero)
            ->setFechaEmision($hora->toDateTime())
            ->setFormaPago(new FormaPagoContado)
            ->setCompany($this->emisor($tienda))
            ->setClient($this->comprador($comprobante))
            ->setDetails($lineas)
            ->setLegends([(new Legend)->setCode('1000')->setValue(self::enLetras($venta->total))]);

        return $this->totales($documento, $venta);
    }

    private function totales(Invoice $documento, Venta $venta): Invoice
    {
        $gravada = BigDecimal::of($venta->op_gravada);
        $exonerada = BigDecimal::of($venta->op_exonerada);
        $inafecta = BigDecimal::of($venta->op_inafecta);

        // Un total en cero no se declara.
        if ($gravada->isPositive()) {
            $documento->setMtoOperGravadas($this->numero($gravada));
        }
        if ($exonerada->isPositive()) {
            $documento->setMtoOperExoneradas($this->numero($exonerada));
        }
        if ($inafecta->isPositive()) {
            $documento->setMtoOperInafectas($this->numero($inafecta));
        }

        return $documento
            ->setMtoIGV((float) $venta->igv)->setTotalImpuestos((float) $venta->igv)
            ->setValorVenta($this->numero($gravada->plus($exonerada)->plus($inafecta)))
            ->setSubTotal((float) $venta->total)->setMtoImpVenta((float) $venta->total);
    }

    private function linea(VentaDetalle $detalle): SaleDetail
    {
        $total = BigDecimal::of($detalle->total);
        abort_unless($total->isPositive(), 422, "No se puede emitir una línea en S/ 0.00 ({$detalle->descripcion}).");
        $base = CalcularVenta::base($total, $detalle->afectacion_igv);
        $igv = $this->numero($total->minus($base));
        $porUnidad = fn (BigDecimal $monto) => $this->numero($monto->dividedBy($detalle->cantidad, 10, RoundingMode::HalfUp));

        return (new SaleDetail)
            ->setCodProducto($detalle->repuesto->sku)->setDescripcion($detalle->descripcion)
            ->setUnidad('NIU')->setCantidad((float) $detalle->cantidad)
            ->setMtoValorUnitario($porUnidad($base))->setMtoPrecioUnitario($porUnidad($total))
            ->setMtoValorVenta($this->numero($base))->setMtoBaseIgv($this->numero($base))
            ->setTipAfeIgv($detalle->afectacion_igv)->setPorcentajeIgv($detalle->afectacion_igv === '10' ? 18 : 0)
            ->setIgv($igv)->setTotalImpuestos($igv);
    }

    private function emisor(ConfiguracionEmpresa $tienda): Company
    {
        $direccion = (new Address)->setUbigueo($tienda->ubigeo)->setDireccion($tienda->direccion_fiscal)->setCodLocal('0000');

        return (new Company)->setRuc($tienda->ruc)->setRazonSocial($tienda->razon_social)
            ->setNombreComercial($tienda->nombre_comercial)->setAddress($direccion);
    }

    private function comprador(Comprobante $comprobante): Client
    {
        $cliente = (new Client)
            ->setTipoDoc($comprobante->cliente_tipo_documento)
            ->setNumDoc($comprobante->cliente_documento ?? '00000000')
            ->setRznSocial($comprobante->cliente_nombre);

        return $comprobante->cliente_direccion
            ? $cliente->setAddress((new Address)->setDireccion($comprobante->cliente_direccion))
            : $cliente;
    }

    /** «SON CUARENTA Y SIETE CON 20/100 SOLES». */
    public static function enLetras(string $total): string
    {
        [$soles, $centimos] = explode('.', $total);
        // ICU parte algunas palabras con un guion invisible.
        $palabras = str_replace("\u{AD}", '', (new NumberFormatter('es', NumberFormatter::SPELLOUT))->format((int) $soles));

        return 'SON '.mb_strtoupper($palabras)." CON {$centimos}/100 SOLES";
    }

    private function numero(BigDecimal $monto): float
    {
        return (float) (string) $monto;
    }
}
