import type { ReactNode } from 'react'
import { cn } from '@/shared/cn'
import { Skeleton } from '@/shared/ui/skeleton'

/** En móvil cada fila pasa a tarjeta de dos columnas; el enlace con `after` abre toda la tarjeta. */
export const FILA =
  'border-t transition-colors duration-150 hover:bg-elevated motion-reduce:transition-none max-sm:relative max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:py-2.5 max-sm:first:border-t-0'
export const CELDA = 'px-3 py-1 max-sm:py-0.5 sm:h-12 lg:h-9 lg:py-0'
/** En tableta la primera columna queda fija al desplazar. */
export const FIJA = 'sm:max-lg:sticky sm:max-lg:left-0 sm:max-lg:bg-surface sm:max-lg:border-r'
export const NUMERO = 'text-right'
/** El enlace que nombra la fila: en tableta mide 44 px para el dedo; en móvil cubre toda la tarjeta. */
export const ENLACE =
  'font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline sm:max-lg:inline-flex sm:max-lg:min-h-11 sm:max-lg:min-w-11 sm:max-lg:items-center max-sm:after:absolute max-sm:after:inset-0'

interface Props {
  columnas: string[]
  /** Desde qué columna son cifras, alineadas a la derecha. */
  cifrasDesde?: number
  children: ReactNode
}

export function Tabla({ columnas, cifrasDesde = columnas.length, children }: Props) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-surface">
      <table className="w-full text-left text-sm max-sm:block">
        <thead className="border-b bg-canvas/50 max-sm:sr-only">
          <tr>
            {columnas.map((titulo, i) => (
              <th
                key={titulo}
                scope="col"
                className={cn(
                  'px-3 py-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase',
                  i === 0 && 'sm:max-lg:sticky sm:max-lg:left-0 sm:max-lg:border-r sm:max-lg:bg-canvas',
                  i >= cifrasDesde && NUMERO,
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

/** Esqueleto con la forma de la tabla: un ancho por columna. */
export function TablaCargando({ etiqueta, columnas, anchos }: { etiqueta: string; columnas: string[]; anchos: string[] }) {
  return (
    <div aria-busy="true" aria-label={etiqueta}>
      <Tabla columnas={columnas}>
        {[1, 2, 3, 4, 5].map((fila) => (
          <tr key={fila} className={FILA}>
            {anchos.map((ancho, i) => (
              <td key={i} className={CELDA}>
                <Skeleton className={ancho} />
              </td>
            ))}
          </tr>
        ))}
      </Tabla>
    </div>
  )
}
