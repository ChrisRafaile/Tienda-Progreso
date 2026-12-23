import { TriangleAlert } from 'lucide-react'
import { cantidad } from '@/features/catalogo/formato'
import { type Compra, importe, type LineaCompra, type Moneda } from '@/features/compras/facturas/tipos'
import { cn } from '@/shared/cn'
import { CELDA, FIJA, FILA, NUMERO, Tabla } from '@/shared/ui/tabla'

const CIFRAS = 1
const AVISOS = { sin_precio: 'Sin precio', margen_negativo: 'Margen negativo' }

function Fila({ linea, moneda }: { linea: LineaCompra; moneda: Moneda }) {
  const { repuesto: r, alerta } = linea

  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-span-2 lg:py-1')}>
        <span className="font-semibold text-foreground">{r.nombre}</span>
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="dato">{r.sku}</span>
          {alerta && (
            <span className="inline-flex items-center gap-1 rounded-md border border-warning/30 bg-warning-soft px-1.5 font-semibold text-warning">
              <TriangleAlert aria-hidden className="size-3" />
              {AVISOS[alerta]}
            </span>
          )}
        </span>
      </td>
      <td className={cn(CELDA, NUMERO, "dato max-sm:col-start-1 max-sm:text-left max-sm:before:content-['Cant._']")}>
        {cantidad(linea.cantidad)}
      </td>
      <td className={cn(CELDA, NUMERO, "dato whitespace-nowrap max-sm:col-start-2 max-sm:before:content-['Precio_']")}>
        {importe(linea.precio_unitario, moneda)}
      </td>
      <td className={cn(CELDA, NUMERO, "dato whitespace-nowrap text-muted-foreground max-sm:col-start-1 max-sm:text-left max-sm:before:content-['Costo_']")}>
        {importe(linea.costo_unitario, moneda)}
      </td>
      <td className={cn(CELDA, NUMERO, 'dato font-semibold whitespace-nowrap max-sm:col-start-2')}>{importe(linea.total, moneda)}</td>
    </tr>
  )
}

export function LineasCompra({ compra: { lineas, moneda, tipo_documento } }: { compra: Compra }) {
  // Solo la factura separa el IGV: en los demás, el costo es lo pagado.
  const sinIgv = tipo_documento === '01' ? ' sin IGV' : ''

  return (
    <Tabla columnas={['Repuesto', 'Cantidad', 'Precio', `Costo${sinIgv}`, `Importe${sinIgv}`]} cifrasDesde={CIFRAS}>
      {lineas.map((linea) => (
        <Fila key={linea.id} linea={linea} moneda={moneda} />
      ))}
    </Tabla>
  )
}
