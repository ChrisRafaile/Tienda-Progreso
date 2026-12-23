import { CircleCheck, CircleSlash } from 'lucide-react'
import { cantidad, hayStock } from '@/features/catalogo/formato'

export function Disponibilidad({ stock }: { stock: string }) {
  const hay = hayStock(stock)
  const Icono = hay ? CircleCheck : CircleSlash

  return (
    <span className={`flex items-center gap-1 whitespace-nowrap ${hay ? 'text-success' : 'text-muted-foreground'}`}>
      <Icono aria-hidden className="size-4" />
      {hay ? `Con stock: ${cantidad(stock)}` : 'Sin stock'}
    </span>
  )
}
