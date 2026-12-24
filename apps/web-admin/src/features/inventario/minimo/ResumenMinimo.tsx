import { Link } from 'react-router'
import { resumirMinimo } from '@/features/inventario/minimo/api'
import { cuantosAgotados, type PaginaMinimo, porReponer } from '@/features/inventario/minimo/tipos'
import { mensajeDe } from '@/shared/api'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function Contenido({ datos }: { datos: PaginaMinimo }) {
  if (datos.total === 0) return <p className="p-4 text-sm text-muted-foreground">Nada por reponer.</p>

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p className="text-lg font-semibold text-foreground">{porReponer(datos.total)}</p>
        <p className="text-sm text-muted-foreground">{cuantosAgotados(datos.agotados)}</p>
      </div>
      <Link to="/stock-minimo" className={buttonVariants({ variant: 'outline' })}>
        Ver la lista
      </Link>
    </div>
  )
}

/** Lo primero que se mira al llegar: cuánto hay que reponer. */
export function ResumenMinimo() {
  const { datos, error, recargar } = useConsulta(resumirMinimo)

  return (
    <Seccion titulo="Stock mínimo">
      {error ? (
        <div className="p-4">
          <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
        </div>
      ) : datos ? (
        <Contenido datos={datos} />
      ) : (
        <div aria-busy="true" aria-label="Cargando stock mínimo" className="p-4">
          <Skeleton className="h-10 w-56" />
        </div>
      )}
    </Seccion>
  )
}
