import { useCallback, useRef, useState } from 'react'
import { listarCompatibilidades, quitarCompatibilidad } from '@/features/catalogo/api'
import { FormularioVehiculo } from '@/features/catalogo/compatibilidad/FormularioVehiculo'
import { ListaVehiculos } from '@/features/catalogo/compatibilidad/ListaVehiculos'
import type { Compatibilidad as Vehiculo } from '@/features/catalogo/tipos'
import { mensajeDe } from '@/shared/api'
import { BotonAlta } from '@/shared/ui/boton-alta'
import { EstadoError } from '@/shared/ui/estado-error'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useCambio } from '@/shared/useCambio'
import { useConsulta } from '@/shared/useConsulta'

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando vehículos" className="flex flex-col gap-2 p-4">
      {[1, 2].map((n) => (
        <Skeleton key={n} className="h-10" />
      ))}
    </div>
  )
}

export function Compatibilidad({ repuestoId, editor }: { repuestoId: number; editor: boolean }) {
  const consultar = useCallback(() => listarCompatibilidades(repuestoId), [repuestoId])
  const { datos, error, recargar } = useConsulta(consultar)
  const { ocupado, cambiar } = useCambio(recargar)
  const [anadiendo, setAnadiendo] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)

  function quitar(vehiculo: Vehiculo) {
    // La fila desaparece: sin esto, el foco vuelve al inicio de la página.
    titulo.current?.focus()
    cambiar(() => quitarCompatibilidad(repuestoId, vehiculo.vehiculo_id), 'Vehículo quitado.')
  }

  return (
    <Seccion
      titulo="Vehículos compatibles"
      tituloRef={titulo}
      accion={editor && datos && <BotonAlta abierto={anadiendo} etiqueta="Añadir vehículo" onClick={() => setAnadiendo(!anadiendo)} />}
    >
      {error ? (
        <div className="p-4">
          <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
        </div>
      ) : (
        !datos && <Cargando />
      )}
      {datos && <ListaVehiculos vehiculos={datos.compatibilidades} quitar={editor ? quitar : undefined} ocupado={ocupado} />}
      {datos && anadiendo && <FormularioVehiculo repuestoId={repuestoId} onAgregado={recargar} />}
    </Seccion>
  )
}
