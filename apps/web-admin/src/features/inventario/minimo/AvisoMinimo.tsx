import { TriangleAlert } from 'lucide-react'
import type { Rol } from '@/features/acceso/tipos'
import { cantidad } from '@/features/catalogo/formato'
import { bajoMinimo, type Repuesto } from '@/features/catalogo/tipos'
import { puedeVerMinimo } from '@/features/inventario/minimo/tipos'

function queda(stock: string) {
  if (Number(stock) === 0) return 'Agotado'

  return Number(stock) === 1 ? 'Queda 1' : `Quedan ${cantidad(stock)}`
}

/** En la ficha, para quien repone. */
export function AvisoMinimo({ repuesto: r, rol }: { repuesto: Repuesto; rol: Rol }) {
  if (!puedeVerMinimo(rol) || !bajoMinimo(r)) return null

  return (
    <p className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-foreground">
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
      <span>{`${queda(r.stock_actual)} y su mínimo es ${cantidad(r.stock_minimo)}: hay que reponer.`}</span>
    </p>
  )
}
