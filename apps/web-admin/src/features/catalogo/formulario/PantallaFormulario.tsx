import { useCallback } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { actualizarRepuesto, crearRepuesto, listarOpciones, pedirRepuesto } from '@/features/catalogo/api'
import { sinPrecio } from '@/features/catalogo/formato'
import { FormularioRepuesto } from '@/features/catalogo/formulario/FormularioRepuesto'
import { type DatosRepuesto, fijaPrecio, type Repuesto } from '@/features/catalogo/tipos'
import { mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

/** El repuesto a editar (si lo hay) y las sugerencias, que pueden faltar sin impedir nada. */
function useDatosFormulario(id: string | undefined) {
  const consultar = useCallback(async () => {
    const [existente, opciones] = await Promise.all([
      id ? pedirRepuesto(id) : undefined,
      listarOpciones().catch(() => ({ marcas: [], categorias: [] })),
    ])
    return { repuesto: existente?.repuesto, opciones }
  }, [id])

  return useConsulta(consultar)
}

function useGuardar(repuesto: Repuesto | undefined) {
  const navegar = useNavigate()
  const avisar = useAvisar()

  return async (datos: Partial<DatosRepuesto>) => {
    if (repuesto && Object.keys(datos).length === 0) return void navegar(`/catalogo/${repuesto.id}`, { replace: true })

    const { repuesto: guardado } = repuesto ? await actualizarRepuesto(repuesto.id, datos) : await crearRepuesto(datos)
    avisar('exito', repuesto ? 'Cambios guardados.' : `Repuesto «${guardado.sku}» creado.`)
    if (sinPrecio(guardado.precio_venta)) {
      avisar('advertencia', 'Quedó sin precio: el administrador debe ponerlo antes de venderlo.')
    }
    void navegar(`/catalogo/${guardado.id}`, { replace: true })
  }
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando formulario" className="grid gap-4 rounded-lg border bg-surface p-4 md:grid-cols-2">
      <Skeleton className="h-6 w-48 md:col-span-2" />
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
        <div key={n} className="flex flex-col gap-1">
          <Skeleton className="w-24" />
          <Skeleton className="h-11" />
        </div>
      ))}
    </div>
  )
}

export function PantallaFormulario({ rol }: { rol: Rol }) {
  const { id } = useParams()
  const { datos, error, cargando, recargar } = useDatosFormulario(id)
  const guardar = useGuardar(datos?.repuesto)

  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (cargando || !datos) return <Cargando />

  return <FormularioRepuesto key={id ?? 'nuevo'} {...datos} ponePrecio={fijaPrecio(rol)} onGuardar={guardar} />
}
