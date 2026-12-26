import { Link } from 'react-router'
import { dinero } from '@/features/catalogo/formato'
import { resumirVentas } from '@/features/reportes/api'
import { type Cifras, cuantasVentas } from '@/features/reportes/tipos'
import { mensajeDe } from '@/shared/api'
import { hoyEnLima } from '@/shared/fecha'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

/** Pide solo el día: el resto del mes no se usa aquí. */
function hoy() {
  const dia = hoyEnLima()

  return resumirVentas({ desde: dia, hasta: dia })
}

function Contenido({ datos }: { datos: Cifras }) {
  const devuelto = Number(datos.devoluciones) > 0 ? ` · Devuelto ${dinero(datos.devoluciones)}` : ''

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p className="dato text-2xl font-semibold text-foreground">{dinero(datos.neto)}</p>
        <p className="dato text-sm text-muted-foreground">
          {cuantasVentas(datos.ventas)}
          {devuelto}
        </p>
      </div>
      <Link to="/reportes" className={buttonVariants({ variant: 'outline' })}>
        Ver reportes
      </Link>
    </div>
  )
}

/** Cómo va el día, con la caja abierta incluida. */
export function VentasDeHoy() {
  const { datos, error, recargar } = useConsulta(hoy)

  return (
    <Seccion titulo="Ventas de hoy">
      {error ? (
        <div className="p-4">
          <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
        </div>
      ) : datos ? (
        <Contenido datos={datos.hoy} />
      ) : (
        <div aria-busy="true" aria-label="Cargando ventas de hoy" className="p-4">
          <Skeleton className="h-12 w-56" />
        </div>
      )}
    </Seccion>
  )
}
