import { useCallback } from 'react'
import { pedirTienda } from '@/features/tienda/api'
import { FormularioDatos } from '@/features/tienda/FormularioDatos'
import { SeccionSeries } from '@/features/tienda/SeccionSeries'
import { mensajeDe } from '@/shared/api'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

export function PantallaTienda() {
  const consultar = useCallback(() => pedirTienda(), [])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  return (
    <div className="flex flex-col gap-5">
      <div className="border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Tienda</h1>
        <p className="text-sm text-muted-foreground">Lo que dice cada comprobante sobre quién lo emite y cómo se numera.</p>
      </div>
      {error ? (
        <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
      ) : cargando || !datos ? (
        <div aria-busy="true" aria-label="Cargando la tienda" className="flex flex-col gap-4">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      ) : (
        <>
          <FormularioDatos inicial={datos.tienda} />
          <SeccionSeries enUso={datos.ambiente} />
        </>
      )}
    </div>
  )
}
