import { PackageCheck, PackageOpen } from 'lucide-react'
import { Link } from 'react-router'
import type { Avance } from '@/features/inventario/conteo/tipos'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { Seccion } from '@/shared/ui/seccion'

export function Barra({ contados, total }: { contados: number; total: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="dato text-sm font-semibold text-foreground">{`${contados} de ${total} contados`}</p>
      <div
        role="progressbar"
        aria-label="Avance del conteo"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={contados}
        className="h-2 overflow-hidden rounded-full border bg-surface"
      >
        <div className="h-full bg-primary" style={{ width: `${total ? (contados * 100) / total : 0}%` }} />
      </div>
    </div>
  )
}

function SinPendientes({ total }: { total: number }) {
  if (total === 0) {
    return (
      <EstadoVacio Icono={PackageOpen} mensaje="Todavía no hay repuestos que contar.">
        <Link to="/catalogo/nuevo" className={buttonVariants()}>
          Crear repuesto
        </Link>
      </EstadoVacio>
    )
  }

  return (
    <EstadoVacio Icono={PackageCheck} mensaje="Todo el catálogo está contado.">
      <Link to="/catalogo" className={buttonVariants({ variant: 'outline' })}>
        Ver el catálogo
      </Link>
    </EstadoVacio>
  )
}

interface Props {
  avance: Avance
  elegir: (id: number) => void
  irA: (pagina: number) => void
}

/** Lo que falta, por anaquel: para recorrer la tienda en orden. */
export function Pendientes({ avance, elegir, irA }: Props) {
  if (avance.contados >= avance.total) return <SinPendientes total={avance.total} />

  return (
    <Seccion titulo="Faltan contar">
      <ul className="divide-y text-sm">
        {avance.pendientes.map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-4 py-1.5">
            <span className="dato w-20 shrink-0 text-xs break-words text-muted-foreground">{r.ubicacion ?? '—'}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-foreground">{r.nombre}</span>
              <span className="dato block text-xs text-muted-foreground">{r.sku}</span>
            </span>
            <Button variant="outline" aria-label={`Contar ${r.nombre}`} onClick={() => elegir(r.id)}>
              Contar
            </Button>
          </li>
        ))}
      </ul>
      <div className="px-4 py-3 empty:hidden">
        <Paginacion {...avance} total={avance.total - avance.contados} irA={irA} />
      </div>
    </Seccion>
  )
}
