import { ArrowLeft } from 'lucide-react'
import { useCallback } from 'react'
import { Link, useParams } from 'react-router'
import { verCaja } from '@/features/caja/api'
import { Cifras } from '@/features/caja/Cifras'
import { Diferencia } from '@/features/caja/Diferencia'
import { Movimientos } from '@/features/caja/movimientos/Movimientos'
import { OtrosMedios } from '@/features/caja/OtrosMedios'
import type { Caja } from '@/features/caja/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { fechaHora } from '@/shared/fecha'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function Arqueo({ caja }: { caja: Caja }) {
  return (
    <Seccion titulo="Arqueo">
      <Cifras
        importes={[
          ['Efectivo inicial', caja.monto_inicial],
          ['Ventas en efectivo', caja.ventas_efectivo ?? '0'],
          ['Ingresos', caja.ingresos],
          ['Egresos', caja.egresos],
          ['Debía haber', caja.monto_esperado ?? '0'],
          ['Contado', caja.monto_contado ?? '0'],
        ]}
      >
        <div className="col-span-2 flex flex-col justify-center bg-surface p-4">
          <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Resultado</dt>
          <dd className="mt-1">
            <Diferencia valor={caja.diferencia ?? '0'} className="text-lg" />
          </dd>
        </div>
      </Cifras>
      {caja.observacion && <p className="border-t px-4 py-3 text-sm whitespace-pre-line text-foreground">{caja.observacion}</p>}
    </Seccion>
  )
}

function Detalle({ caja }: { caja: Caja }) {
  if (!caja.cerrada_en) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-foreground">Esta caja sigue abierta: el arqueo se ve al cerrarla.</p>
        <Link to="/caja" className={buttonVariants()}>
          Ir a la caja
        </Link>
      </div>
    )
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Abrió {caja.abierta_por} el {fechaHora(caja.abierta_en)}. Cerró {caja.cerrada_por} el {fechaHora(caja.cerrada_en)}.
      </p>
      <Arqueo caja={caja} />
      <OtrosMedios caja={caja} />
      <Movimientos cajaId={caja.id} />
    </>
  )
}

export function DetalleCaja() {
  const { id = '' } = useParams()
  const consultar = useCallback(() => verCaja(id), [id])
  const { datos, error, recargar } = useConsulta(consultar)
  const noExiste = error instanceof ErrorApi && error.estado === 404

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-start gap-2 border-b pb-4">
        <Link to="/caja/historial" className={buttonVariants({ variant: 'ghost' })}>
          <ArrowLeft aria-hidden className="size-4" />
          Historial de cajas
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {datos ? `Caja del ${fechaHora(datos.caja.abierta_en).slice(0, 10)}` : 'Caja'}
        </h1>
      </div>
      {error ? (
        <EstadoError mensaje={noExiste ? 'Esa caja no existe.' : mensajeDe(error)} reintentar={recargar} />
      ) : datos ? (
        <Detalle caja={datos.caja} />
      ) : (
        <div aria-busy="true" aria-label="Cargando el arqueo">
          <Skeleton className="h-48 rounded-lg" />
        </div>
      )}
    </div>
  )
}
