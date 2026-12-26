import { Link } from 'react-router'
import { resumirComprobantes } from '@/features/comprobantes/api'
import type { Resumen } from '@/features/comprobantes/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { soloFecha } from '@/shared/fecha'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

const cuantos = (n: number) => `${n} ${n === 1 ? 'comprobante' : 'comprobantes'}`

function Aviso({ grave, texto, estado, enlace }: { grave?: boolean; texto: string; estado: string; enlace: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 px-4 py-3', grave ? 'bg-danger-soft text-destructive' : 'bg-warning-soft text-warning')}>
      <p className="min-w-0 flex-1 text-sm font-semibold">{texto}</p>
      <Link to={`/comprobantes?estado=${estado}`} className={buttonVariants({ variant: 'outline' })}>
        {enlace}
      </Link>
    </div>
  )
}

function Avisos({ datos }: { datos: Resumen }) {
  const rechazados = `${cuantos(datos.rechazados)} ${datos.rechazados === 1 ? 'rechazado' : 'rechazados'} por SUNAT: revisa el motivo.`
  // El plazo corre desde la emisión: se dice desde cuándo espera.
  const desde = datos.pendiente_desde ? `; el más antiguo, del ${soloFecha(datos.pendiente_desde)}` : ''
  const pendientes = `${cuantos(datos.pendientes)} por enviar${desde}. SUNAT da 3 días a las facturas y 5 a las boletas.`

  return (
    <div className="flex flex-col gap-px bg-border">
      {datos.rechazados > 0 && <Aviso grave texto={rechazados} estado="rechazado" enlace="Ver rechazados" />}
      {datos.pendientes > 0 && <Aviso texto={pendientes} estado="pendiente" enlace="Ver pendientes" />}
    </div>
  )
}

/** Lo que falta ante SUNAT. En Inicio siempre se ve; sobre la lista, solo si hay algo. */
export function AnteSunat({ siempre = false }: { siempre?: boolean }) {
  const { datos, error, recargar } = useConsulta(resumirComprobantes)
  const hay = datos ? datos.pendientes + datos.rechazados > 0 : false

  if (!siempre && !hay && !error) return null

  return (
    <Seccion titulo="Ante SUNAT">
      {error ? (
        <div className="p-4">
          <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
        </div>
      ) : !datos ? (
        <div aria-busy="true" aria-label="Cargando estado ante SUNAT" className="p-4">
          <Skeleton className="h-10 w-56" />
        </div>
      ) : hay ? (
        <Avisos datos={datos} />
      ) : (
        <p className="p-4 text-sm text-muted-foreground">Todo está enviado y sin rechazos.</p>
      )}
    </Seccion>
  )
}
