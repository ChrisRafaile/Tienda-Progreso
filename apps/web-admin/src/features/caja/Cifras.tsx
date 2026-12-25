import type { ReactNode } from 'react'
import { dinero } from '@/features/catalogo/formato'
import { cn } from '@/shared/cn'

interface Props {
  importes: [string, string][]
  /** Para que no quede un hueco cuando no son cuatro. */
  columnas?: string
  children?: ReactNode
}

/** Importes con su nombre, en rejilla. */
export function Cifras({ importes, columnas = 'grid-cols-2 sm:grid-cols-4', children }: Props) {
  return (
    <dl className={cn('grid gap-px bg-border', columnas)}>
      {importes.map(([nombre, valor]) => (
        <div key={nombre} className="bg-surface p-4">
          <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{nombre}</dt>
          <dd className="dato mt-1 text-base font-semibold text-foreground">{dinero(valor)}</dd>
        </div>
      ))}
      {children}
    </dl>
  )
}
