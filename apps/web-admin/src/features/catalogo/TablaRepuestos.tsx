import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router'
import { Precio } from '@/features/catalogo/Etiquetas'
import { DeBaja } from '@/shared/ui/de-baja'
import { cantidad } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { cn } from '@/shared/cn'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Repuesto', 'Marca', 'SKU', 'Anaquel', 'Stock', 'Precio']

function Fila({ repuesto: r }: { repuesto: Repuesto }) {
  const bajo = r.activo && Number(r.stock_actual) <= Number(r.stock_minimo)

  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-start-1')}>
        <span className="flex flex-wrap items-center gap-2">
          <Link
            to={`/catalogo/${r.id}`}
            data-parada
            className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
          >
            {r.nombre}
          </Link>
          {!r.activo && <DeBaja />}
        </span>
      </td>
      <td className={cn(CELDA, 'text-muted-foreground max-sm:col-start-1')}>{r.marca}</td>
      <td className={cn(CELDA, 'dato whitespace-nowrap text-muted-foreground max-sm:col-start-2 max-sm:text-right')}>
        {r.sku}
      </td>
      <td className={cn(CELDA, "dato whitespace-nowrap max-sm:col-start-1 max-sm:text-xs max-sm:text-muted-foreground max-sm:before:content-['Anaquel_']")}>
        {r.ubicacion ?? '—'}
      </td>
      <td
        title={bajo ? 'Stock en o bajo el mínimo' : undefined}
        className={cn(
          CELDA,
          NUMERO,
          "dato whitespace-nowrap max-sm:col-start-2 max-sm:text-xs max-sm:before:content-['Stock_']",
          bajo && 'font-semibold text-warning',
        )}
      >
        {bajo && <AlertTriangle aria-hidden className="mr-1 inline size-3.5 align-text-bottom" />}
        {cantidad(r.stock_actual)}
      </td>
      <td className={cn(CELDA, NUMERO, 'whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1')}>
        <Precio valor={r.precio_venta} />
      </td>
    </tr>
  )
}

export function TablaRepuestos({ repuestos }: { repuestos: Repuesto[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={4}>
      {repuestos.map((r) => (
        <Fila key={r.id} repuesto={r} />
      ))}
    </Tabla>
  )
}

export function RepuestosCargando() {
  return <TablaCargando etiqueta="Cargando repuestos" columnas={COLUMNAS} anchos={['w-44', 'w-20', 'w-24', 'w-12', 'w-8', 'w-16']} />
}
