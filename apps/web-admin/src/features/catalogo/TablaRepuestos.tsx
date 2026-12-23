import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { DeBaja, Precio } from '@/features/catalogo/Etiquetas'
import { cantidad } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { cn } from '@/shared/cn'
import { Skeleton } from '@/shared/ui/skeleton'

const COLUMNAS = ['Repuesto', 'Marca', 'SKU', 'Anaquel', 'Stock', 'Precio']
/** En móvil cada fila pasa a tarjeta de dos columnas y toda ella abre la ficha. */
const FILA =
  'border-t transition-colors duration-150 hover:bg-elevated motion-reduce:transition-none max-sm:relative max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:py-2.5 max-sm:first:border-t-0'
const CELDA = 'px-3 py-1 max-sm:py-0.5 sm:h-12 lg:h-9 lg:py-0'
/** En tableta la primera columna queda fija al desplazar. */
const FIJA = 'sm:max-lg:sticky sm:max-lg:left-0 sm:max-lg:bg-surface sm:max-lg:border-r'
const NUMERO = 'text-right'

function Marco({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-surface">
      <table className="w-full text-left text-sm max-sm:block">
        <thead className="border-b bg-canvas/50 max-sm:sr-only">
          <tr>
            {COLUMNAS.map((titulo, i) => (
              <th
                key={titulo}
                scope="col"
                className={cn(
                  'px-3 py-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase',
                  i === 0 && 'sm:max-lg:sticky sm:max-lg:left-0 sm:max-lg:border-r sm:max-lg:bg-canvas',
                  i > 3 && NUMERO,
                )}
              >
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-sm:block">{children}</tbody>
      </table>
    </div>
  )
}

function Fila({ repuesto: r }: { repuesto: Repuesto }) {
  const bajo = r.activo && Number(r.stock_actual) <= Number(r.stock_minimo)

  return (
    <tr className={cn(FILA, !r.activo && 'opacity-80')}>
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
    <Marco>
      {repuestos.map((r) => (
        <Fila key={r.id} repuesto={r} />
      ))}
    </Marco>
  )
}

export function TablaCargando() {
  return (
    <div aria-busy="true" aria-label="Cargando repuestos">
      <Marco>
        {[1, 2, 3, 4, 5].map((fila) => (
          <tr key={fila} className={FILA}>
            {['w-44', 'w-20', 'w-24', 'w-12', 'w-8', 'w-16'].map((ancho, i) => (
              <td key={i} className={CELDA}>
                <Skeleton className={ancho} />
              </td>
            ))}
          </tr>
        ))}
      </Marco>
    </div>
  )
}
