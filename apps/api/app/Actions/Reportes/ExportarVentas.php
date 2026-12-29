<?php

namespace App\Actions\Reportes;

use App\Models\VentaPago;
use App\Support\Csv;
use Generator;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * El periodo en renglones para una hoja de cálculo: cada venta y, después, cada nota de crédito en
 * negativo. Se leen por bloques, con una consulta cada uno, para no cargar un año en memoria.
 */
class ExportarVentas
{
    public const TITULOS = [
        'Fecha', 'Hora', 'Documento', 'Serie', 'Número', 'Corrige', 'Venta', 'Tipo doc.', 'N.° doc.', 'Cliente', 'Gravada',
        'Exonerada', 'Inafecta', 'IGV', 'Total', 'Efectivo', 'Yape', 'Plin', 'Tarjeta', 'Depósito', 'Vendedor', 'Estado',
        'Estado SUNAT',
    ];

    private const DOCUMENTOS = ['01' => 'Factura', '03' => 'Boleta', '07' => 'Nota de crédito'];

    /** Catálogo 06 de SUNAT. */
    private const IDENTIDADES = ['1' => 'DNI', '4' => 'CE', '6' => 'RUC', '7' => 'Pasaporte'];

    private const IMPORTES = ['op_gravada', 'op_exonerada', 'op_inafecta', 'igv', 'total'];

    public function __construct(private readonly int $bloque = 1000) {}

    /** @return Generator<int, list<string|int|null>> */
    public function __invoke(Periodo $periodo): Generator
    {
        foreach ($this->porBloques($this->ventas($periodo), 'v.created_at', 'v.id') as $venta) {
            yield $this->renglon($venta);
        }
        foreach ($this->porBloques($this->notas($periodo), 'c.emitido_en', 'c.id') as $nota) {
            yield $this->renglon($nota);
        }
    }

    /** Sigue desde el último leído: cada bloque cuesta lo mismo, por lejos que vaya. */
    private function porBloques(Builder $consulta, string $fecha, string $id): Generator
    {
        $ultimo = null;
        do {
            $filas = (clone $consulta)
                ->when($ultimo, fn (Builder $q) => $q->whereRaw("({$fecha}, {$id}) > (?, ?)", $ultimo))
                ->orderBy($fecha)->orderBy($id)->limit($this->bloque)->get();
            yield from $filas;
            $ultimo = $filas->isEmpty() ? null : [$filas->last()->momento, $filas->last()->orden];
        } while ($filas->count() === $this->bloque);
    }

    private function renglon(object $f): array
    {
        return [
            $f->fecha, $f->hora, self::DOCUMENTOS[$f->tipo] ?? 'Sin comprobante', $f->serie, $f->numero,
            Csv::texto($f->corrige), $f->venta, self::IDENTIDADES[$f->doc_tipo] ?? '', Csv::documento($f->doc_numero),
            Csv::texto($f->cliente), ...array_map(fn (string $c) => $f->{$c}, [...self::IMPORTES, ...VentaPago::MEDIOS]),
            Csv::texto($f->vendedor), $f->estado === 'anulada' ? 'Anulada' : 'Completada',
            $f->sunat === null ? '' : ucfirst($f->sunat).($f->ambiente === 'beta' ? ' (pruebas)' : ''),
        ];
    }

    /**
     * Todas, también las anuladas, para no dejar huecos en la numeración. Lo anulado con nota conserva
     * sus importes (la nota los resta); lo anulado sin nota va en cero. Ninguna anulada suma medios de pago.
     */
    private function ventas(Periodo $periodo): Builder
    {
        $sinEfecto = "v.estado = 'anulada' and not exists (select 1 from comprobantes n where n.venta_id = v.id and n.tipo = '07')";
        $importes = array_map(fn (string $c) => "case when {$sinEfecto} then 0.00 else v.{$c} end as {$c}", self::IMPORTES);
        $medios = array_map(fn (string $m) => "case when v.estado = 'anulada' then 0.00 else p.{$m} end as {$m}", VentaPago::MEDIOS);
        $pagado = array_map(fn (string $m) => "coalesce(sum(monto) filter (where medio = '{$m}'), 0.00) as {$m}", VentaPago::MEDIOS);

        return $periodo->entre(DB::table('ventas as v'), 'v.created_at')
            ->join('usuarios as u', 'u.id', '=', 'v.vendedor_id')
            ->leftJoin('clientes as cl', 'cl.id', '=', 'v.cliente_id')
            ->leftJoinLateral(DB::table('comprobantes')->whereColumn('venta_id', 'v.id')->whereIn('tipo', ['01', '03'])
                ->orderByDesc('id')->limit(1), 'c')
            ->joinLateral(DB::table('venta_pagos')->selectRaw(implode(', ', $pagado))->whereColumn('venta_id', 'v.id'), 'p')
            ->selectRaw($this->comunes('v.created_at').', v.id as orden, v.id as venta, c.tipo, c.serie, c.numero,
                null as corrige, c.estado_sunat as sunat, c.ambiente, v.estado,
                coalesce(c.cliente_tipo_documento, cl.tipo_documento) as doc_tipo,
                coalesce(c.cliente_documento, cl.numero_documento) as doc_numero,
                coalesce(c.cliente_nombre, cl.nombre) as cliente, u.nombre as vendedor, '.implode(', ', [...$importes, ...$medios]));
    }

    /**
     * Lo devuelto, en negativo y en el medio por el que se devolvió. Si una rechazada se volvió a emitir,
     * los importes van en la nueva, que es la que vale, y el dinero se queda en la que lo movió.
     */
    private function notas(Periodo $periodo): Builder
    {
        $importes = array_map(fn (string $c) => "case when s.id is null then -c.{$c} else 0.00 end as {$c}", self::IMPORTES);
        $medios = array_map(fn (string $m) => "case when c.devolucion_medio = '{$m}' then -c.total else 0.00 end as {$m}", VentaPago::MEDIOS);
        $notas = DB::table('comprobantes as c')->where('c.tipo', '07')
            ->join('comprobantes as r', 'r.id', '=', 'c.referencia_id')
            ->leftJoin('comprobantes as s', 's.reemplaza_id', '=', 'c.id')
            ->join('ventas as v', 'v.id', '=', 'c.venta_id')
            ->join('usuarios as u', 'u.id', '=', 'v.vendedor_id');

        return $periodo->entre($notas, 'c.emitido_en')
            ->selectRaw($this->comunes('c.emitido_en').", c.id as orden, v.id as venta, c.tipo, c.serie, c.numero,
                r.serie || '-' || r.numero as corrige, c.estado_sunat as sunat, c.ambiente, v.estado,
                c.cliente_tipo_documento as doc_tipo, c.cliente_documento as doc_numero, c.cliente_nombre as cliente,
                u.nombre as vendedor, ".implode(', ', [...$importes, ...$medios]));
    }

    /** El momento exacto, para seguir desde él, y el día y la hora de Lima. */
    private function comunes(string $momento): string
    {
        $lima = "{$momento} at time zone 'America/Lima'";

        return "{$momento} as momento, to_char({$lima}, 'YYYY-MM-DD') as fecha, to_char({$lima}, 'HH24:MI') as hora";
    }
}
