import { CircleCheck, CircleSlash, PencilLine } from 'lucide-react'
import { ESTADOS, type EstadoCompra } from '@/features/compras/facturas/tipos'
import { cn } from '@/shared/cn'

const ASPECTO = {
  borrador: { Icono: PencilLine, clases: 'border-warning/30 bg-warning-soft text-warning' },
  registrada: { Icono: CircleCheck, clases: 'border-success/30 bg-success-soft text-success' },
  anulada: { Icono: CircleSlash, clases: 'border-border bg-elevated text-muted-foreground' },
}

export function Estado({ estado }: { estado: EstadoCompra }) {
  const { Icono, clases } = ASPECTO[estado]

  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', clases)}>
      <Icono aria-hidden className="size-3.5 shrink-0" />
      {ESTADOS[estado]}
    </span>
  )
}
