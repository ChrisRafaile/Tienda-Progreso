import { CircleCheck, CircleSlash } from 'lucide-react'
import { cantidad, hayStock } from '@/features/catalogo/formato'

export function Disponibilidad({ stock }: { stock: string }) {
  const hay = hayStock(stock)
  const Icono = hay ? CircleCheck : CircleSlash

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${
        hay ? 'border-success/30 bg-success-soft text-success' : 'border-border bg-elevated text-muted-foreground'
      }`}
    >
      <Icono aria-hidden className="size-3.5 shrink-0" />
      {hay ? `Con stock: ${cantidad(stock)}` : 'Sin stock'}
    </span>
  )
}
