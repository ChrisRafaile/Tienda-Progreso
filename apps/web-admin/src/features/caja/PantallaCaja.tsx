import { History, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { cajaActual } from '@/features/caja/api'
import { CierreCaja } from '@/features/caja/cierre/CierreCaja'
import { Cifras } from '@/features/caja/Cifras'
import { FormularioApertura } from '@/features/caja/FormularioApertura'
import { Movimientos } from '@/features/caja/movimientos/Movimientos'
import { OtrosMedios } from '@/features/caja/OtrosMedios'
import type { Caja } from '@/features/caja/tipos'
import { mensajeDe } from '@/shared/api'
import { fechaHora } from '@/shared/fecha'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function Abierta({ caja, onCambio }: { caja: Caja; onCambio: () => void }) {
  return (
    <>
      <Seccion titulo="En esta caja">
        <Cifras
          columnas="sm:grid-cols-3"
          importes={[
            ['Efectivo inicial', caja.monto_inicial],
            ['Ingresos', caja.ingresos],
            ['Egresos', caja.egresos],
          ]}
        />
      </Seccion>
      <OtrosMedios caja={caja} />
      <Movimientos key={caja.id} cajaId={caja.id} onCambio={onCambio} />
      <CierreCaja key={`cierre-${caja.id}`} cajaId={caja.id} />
    </>
  )
}

function Contenido({ caja, recargar }: { caja: Caja | null; recargar: () => void }) {
  if (caja) return <Abierta caja={caja} onCambio={recargar} />

  return (
    <EstadoVacio Icono={Wallet} mensaje="La caja está cerrada.">
      <FormularioApertura onAbierta={recargar} />
    </EstadoVacio>
  )
}

export function PantallaCaja() {
  const { datos, error, recargar } = useConsulta(cajaActual)
  const caja = datos?.caja

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{caja ? 'Caja abierta' : 'Caja'}</h1>
          <p className="text-sm text-muted-foreground">
            {caja ? `Abrió ${caja.abierta_por} el ${fechaHora(caja.abierta_en)}.` : 'La caja del mostrador.'}
          </p>
        </div>
        <Link to="/caja/historial" className={buttonVariants({ variant: 'outline' })}>
          <History aria-hidden className="size-4" />
          Historial de cajas
        </Link>
      </div>
      {error ? (
        <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
      ) : datos ? (
        <Contenido caja={datos.caja} recargar={recargar} />
      ) : (
        <div aria-busy="true" aria-label="Cargando la caja" className="flex flex-col gap-3">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      )}
    </div>
  )
}
