import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { pedirCostos } from '@/features/compras/api'
import { TablaCostos } from '@/features/compras/costos/TablaCostos'
import { mensajeDe } from '@/shared/api'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Paginacion } from '@/shared/ui/paginacion'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando historial de costos" className="flex flex-col gap-2">
      {[1, 2, 3].map((n) => (
        <Skeleton key={n} className="h-10" />
      ))}
    </div>
  )
}

function SinCompras({ comprador }: { comprador: boolean }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">Todavía no hay compras registradas de este repuesto.</p>
      {comprador && (
        <Link to="/compras/nueva" className={buttonVariants({ variant: 'outline' })}>
          Registrar compra
        </Link>
      )}
    </div>
  )
}

/** A cuánto se compró. `comprador`: puede abrir y registrar compras. */
export function HistorialCostos({ repuestoId, comprador }: { repuestoId: number; comprador: boolean }) {
  const [pagina, setPagina] = useState(1)
  const consultar = useCallback(() => pedirCostos(repuestoId, pagina), [repuestoId, pagina])
  const { datos, error, recargar } = useConsulta(consultar)

  return (
    <Seccion titulo="Historial de costos">
      <div className="flex flex-col gap-3 p-4">
        {error ? <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} /> : !datos && <Cargando />}
        {!error && datos && datos.total === 0 && <SinCompras comprador={comprador} />}
        {!error && datos && datos.total > 0 && (
          <>
            <TablaCostos costos={datos.costos} abrible={comprador} />
            <p className="text-xs text-muted-foreground">En soles. Con factura, sin IGV; con boleta u otro documento, lo pagado.</p>
            <Paginacion {...datos} irA={setPagina} />
          </>
        )}
      </div>
    </Seccion>
  )
}
