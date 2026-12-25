import { ArrowLeftRight } from 'lucide-react'
import { useCallback, useState } from 'react'
import { movimientosDe } from '@/features/caja/api'
import { FormularioMovimiento } from '@/features/caja/movimientos/FormularioMovimiento'
import { TablaMovimientos } from '@/features/caja/movimientos/TablaMovimientos'
import { mensajeDe } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Paginacion } from '@/shared/ui/paginacion'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function useMovimientos(cajaId: number) {
  const [pagina, setPagina] = useState(1)
  const consultar = useCallback(() => movimientosDe(cajaId, pagina), [cajaId, pagina])

  return { ...useConsulta(consultar), pagina, irA: setPagina }
}

function Lista({ datos, error, recargar, irA }: ReturnType<typeof useMovimientos>) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) {
    return (
      <div aria-busy="true" aria-label="Cargando movimientos" className="flex flex-col gap-2">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    )
  }
  if (datos.total === 0) return <p className="text-sm text-muted-foreground">Sin ingresos ni egresos en esta caja.</p>

  return (
    <>
      <TablaMovimientos movimientos={datos.movimientos} />
      <Paginacion {...datos} irA={irA} />
    </>
  )
}

/** Sin `onCambio` es de solo lectura: la caja ya está cerrada. */
export function Movimientos({ cajaId, onCambio }: { cajaId: number; onCambio?: () => void }) {
  const lista = useMovimientos(cajaId)
  const [anotando, setAnotando] = useState<'sin-abrir' | 'abierto' | 'cerrado'>('sin-abrir')

  function guardado() {
    setAnotando('cerrado')
    // Lo nuevo sale en la primera página.
    if (lista.pagina === 1) lista.recargar()
    else lista.irA(1)
    onCambio?.()
  }

  return (
    <Seccion titulo="Ingresos y egresos">
      {anotando === 'abierto' && onCambio && (
        <FormularioMovimiento cajaId={cajaId} onGuardado={guardado} onCancelar={() => setAnotando('cerrado')} />
      )}
      <div className="flex flex-col items-start gap-3 p-4 *:w-full">
        {onCambio && anotando !== 'abierto' && (
          <Button variant="outline" className="!w-auto" autoFocus={anotando === 'cerrado'} onClick={() => setAnotando('abierto')}>
            <ArrowLeftRight aria-hidden className="size-4" />
            Anotar movimiento
          </Button>
        )}
        <Lista {...lista} />
      </div>
    </Seccion>
  )
}
