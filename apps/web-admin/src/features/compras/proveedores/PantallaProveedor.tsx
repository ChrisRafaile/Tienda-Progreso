import { useCallback } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { actualizarProveedor, crearProveedor, pedirProveedor } from '@/features/compras/api'
import { FormularioProveedor } from '@/features/compras/proveedores/FormularioProveedor'
import { type DatosProveedor, nombreDe, type Proveedor } from '@/features/compras/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function useGuardar(proveedor: Proveedor | undefined) {
  const navegar = useNavigate()
  const avisar = useAvisar()

  return async (datos: Partial<DatosProveedor>) => {
    if (!proveedor) {
      const creado = await crearProveedor(datos)
      avisar('exito', `Proveedor «${nombreDe(creado.proveedor)}» creado.`)
    } else if (Object.keys(datos).length > 0) {
      await actualizarProveedor(proveedor.id, datos)
      avisar('exito', 'Cambios guardados.')
    }
    void navegar('/proveedores', { replace: true })
  }
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando proveedor" className="grid gap-4 rounded-lg border bg-surface p-5 md:grid-cols-2">
      <Skeleton className="h-7 w-48 md:col-span-2" />
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
        <div key={n} className="flex flex-col gap-1">
          <Skeleton className="w-24" />
          <Skeleton className="h-11" />
        </div>
      ))}
    </div>
  )
}

const mensaje = (error: unknown) =>
  error instanceof ErrorApi && error.estado === 404 ? 'Ese proveedor no existe.' : mensajeDe(error)

function Existente({ id }: { id: string }) {
  const consultar = useCallback(() => pedirProveedor(id), [id])
  const { datos, error, cargando, recargar } = useConsulta(consultar)
  const guardar = useGuardar(datos?.proveedor)

  if (error) return <EstadoError mensaje={mensaje(error)} reintentar={recargar} />
  if (cargando || !datos) return <Cargando />

  return <FormularioProveedor key={id} proveedor={datos.proveedor} onGuardar={guardar} />
}

function Nuevo() {
  return <FormularioProveedor proveedor={undefined} onGuardar={useGuardar(undefined)} />
}

export function PantallaProveedor() {
  const { id } = useParams()

  if (id === undefined) return <Nuevo />
  if (!/^\d+$/.test(id)) return <Navigate to="/proveedores" replace />

  return <Existente id={id} />
}
