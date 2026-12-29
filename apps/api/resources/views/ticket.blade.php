@php
    $nombres = ['01' => 'factura electrónica', '03' => 'boleta de venta electrónica', '07' => 'nota de crédito electrónica'];
    $nombre = $nombres[$comprobante->tipo];
    $cantidad = fn (string $c) => str_contains($c, '.') ? rtrim(rtrim($c, '0'), '.') : $c;
    // El precio por unidad ya con su rebaja: el mismo que declara el XML.
    $unitario = fn ($l) => (string) \Brick\Math\BigDecimal::of($l->total)->dividedBy($l->cantidad, 2, \Brick\Math\RoundingMode::HalfUp);
    $totales = array_filter([
        'Op. gravada' => $comprobante->op_gravada,
        'Op. exonerada' => $comprobante->op_exonerada,
        'Op. inafecta' => $comprobante->op_inafecta,
    ], fn (string $monto) => $monto !== '0.00');
@endphp
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>{{ $comprobante->serie }}-{{ $comprobante->numero }}</title>
<style>
    @page { margin: 0; }
    body { width: 72mm; margin: 0 auto; padding: 3mm 0; font-family: 'DejaVu Sans', Arial, sans-serif; font-size: 8pt; line-height: 1.3; }
    p { margin: 0; }
    .centro { text-align: center; }
    .fuerte { font-weight: bold; }
    .corte { border-top: 1px dashed; margin: 2mm 0; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 0 0 1mm; vertical-align: top; }
    .monto { text-align: right; white-space: nowrap; padding-left: 2mm; }
    .total td { font-size: 10pt; font-weight: bold; }
    .qr { width: 32mm; height: 32mm; }
    .logo { width: 50mm; height: 8mm; margin-bottom: 1mm; }
    .resumen { font-size: 7pt; word-wrap: break-word; }
</style>
</head>
<body>
@if ($comprobante->ambiente !== 'produccion')
    <p class="centro fuerte">DOCUMENTO DE PRUEBA · SIN VALOR TRIBUTARIO</p>
    <div class="corte"></div>
@endif
<p class="centro"><img class="logo" src="{{ $logo }}" alt=""></p>
<p class="centro fuerte">{{ $tienda->nombre_comercial }}</p>
<p class="centro">{{ $tienda->razon_social }}</p>
<p class="centro">RUC {{ $tienda->ruc }}</p>
<p class="centro">{{ $tienda->direccion_fiscal }}</p>
<div class="corte"></div>
<p class="centro fuerte">{{ mb_strtoupper($nombre) }}</p>
<p class="centro fuerte">{{ $comprobante->serie }}-{{ $comprobante->numero }}</p>
<div class="corte"></div>
<p>Fecha de emisión: {{ $emitido }}</p>
<p>Cliente: {{ $comprobante->cliente_nombre }}</p>
@if ($comprobante->cliente_documento)
    <p>{{ ['1' => 'DNI', '6' => 'RUC', '4' => 'Carné de extranjería', '7' => 'Pasaporte'][$comprobante->cliente_tipo_documento] ?? 'Documento' }} {{ $comprobante->cliente_documento }}</p>
@endif
@if ($comprobante->cliente_direccion)
    <p>{{ $comprobante->cliente_direccion }}</p>
@endif
<p>Moneda: soles</p>
@if ($corrige)
    <p>Modifica: {{ $nombres[$corrige->tipo] }} {{ $corrige->serie }}-{{ $corrige->numero }}</p>
    <p>Motivo: {{ $comprobante->motivo_texto }}</p>
@endif
<div class="corte"></div>
<table>
    @foreach ($lineas as $linea)
        <tr><td colspan="2">{{ $linea->descripcion }} ({{ $linea->repuesto->sku }})</td></tr>
        <tr>
            <td>{{ $cantidad($linea->cantidad) }} und × {{ $unitario($linea) }}@if ($linea->descuento !== '0.00') (incluye rebaja {{ $linea->descuento }})@endif</td>
            <td class="monto">{{ $linea->total }}</td>
        </tr>
    @endforeach
</table>
<div class="corte"></div>
<table>
    @foreach ($totales as $concepto => $monto)
        <tr><td>{{ $concepto }}</td><td class="monto">S/ {{ $monto }}</td></tr>
    @endforeach
    <tr><td>IGV 18%</td><td class="monto">S/ {{ $comprobante->igv }}</td></tr>
    <tr class="total"><td>TOTAL</td><td class="monto">S/ {{ $comprobante->total }}</td></tr>
</table>
<p>{{ $enLetras }}</p>
<div class="corte"></div>
<p class="centro"><img class="qr" src="{{ $qr }}" alt="Código QR del comprobante"></p>
<p class="centro resumen">Valor resumen: {{ $comprobante->hash_firma }}</p>
<p class="centro">Representación impresa de la {{ $nombre }}.</p>
</body>
</html>
