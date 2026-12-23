import { CircleAlert, CircleSlash } from 'lucide-react'
import { dinero, sinPrecio } from '@/features/catalogo/formato'

const BASE = 'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap'

export function Precio({ valor }: { valor: string }) {
  if (!sinPrecio(valor)) return <span className="dato">{dinero(valor)}</span>

  return (
    <span className={`${BASE} bg-warning-soft text-warning`}>
      <CircleAlert aria-hidden className="size-3.5" />
      Sin precio
    </span>
  )
}

export function DeBaja() {
  return (
    <span className={`${BASE} bg-elevated text-muted-foreground`}>
      <CircleSlash aria-hidden className="size-3.5" />
      De baja
    </span>
  )
}
