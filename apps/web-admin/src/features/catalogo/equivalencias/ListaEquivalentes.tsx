import { X } from 'lucide-react'
import { Link } from 'react-router'
import { Disponibilidad } from '@/features/catalogo/equivalencias/Disponibilidad'
import { DeBaja, Precio } from '@/features/catalogo/Etiquetas'
import type { Repuesto } from '@/features/catalogo/tipos'
import { Button } from '@/shared/ui/button'

interface Props {
  equivalentes: Repuesto[]
  /** Solo quien puede editar el catálogo. */
  quitar: ((repuesto: Repuesto) => void) | undefined
  ocupado: boolean
}

export function ListaEquivalentes({ equivalentes, quitar, ocupado }: Props) {
  if (equivalentes.length === 0) return <p className="text-sm text-muted-foreground">Sin equivalencias registradas.</p>

  return (
    <ul className="text-sm">
      {equivalentes.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t py-2 first:border-t-0">
          <div className="min-w-48 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <Link to={`/catalogo/${r.id}`} className="font-semibold underline underline-offset-4">
                {r.nombre}
              </Link>
              {!r.activo && <DeBaja />}
            </span>
            <p className="text-muted-foreground">
              {r.marca} · <span className="dato">{r.sku}</span> · Anaquel <span className="dato">{r.ubicacion ?? '—'}</span>
            </p>
          </div>
          <Disponibilidad stock={r.stock_actual} />
          <Precio valor={r.precio_venta} />
          {quitar && (
            <Button variant="ghost" disabled={ocupado} aria-label={`Quitar equivalencia con ${r.nombre}`} onClick={() => quitar(r)}>
              <X aria-hidden className="size-4" />
              Quitar
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}
