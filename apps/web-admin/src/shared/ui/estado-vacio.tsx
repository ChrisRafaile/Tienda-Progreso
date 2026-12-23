import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** Qué falta y, debajo, el botón que lo resuelve. */
export function EstadoVacio({ Icono, mensaje, children }: { Icono: LucideIcon; mensaje: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border bg-surface p-6">
      <Icono aria-hidden className="size-6 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">{mensaje}</p>
      {children}
    </div>
  )
}
