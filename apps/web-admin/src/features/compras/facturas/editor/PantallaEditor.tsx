import { useCallback } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { crearCompra, pedirCompra, reemplazarCompra } from '@/features/compras/facturas/api'
import { FormularioCompra } from '@/features/compras/facturas/editor/FormularioCompra'
import type { Compra, DatosCompra } from '@/features/compras/facturas/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function useGuardar(compra: Compra | undefined) {
  const navegar = useNavigate()
  const avisar = useAvisar()

  return async (datos: DatosCompra, clave: string) => {
    const { compra: guardada } = compra ? await reemplazarCompra(compra.id, datos) : await crearCompra(datos, clave)
    avisar('exito', 'Borrador guardado.')
    void navegar(`/compras/${guardada.id}`, { replace: true })
  }
}

function Editor({ compra }: { compra: Compra | undefined }) {
  return <FormularioCompra compra={compra} onGuardar={useGuardar(compra)} />
}

const mensaje = (error: unknown) =>
  error instanceof ErrorApi && error.estado === 404 ? 'Esa compra no existe.' : mensajeDe(error)

function Existente({ id }: { id: string }) {
  const consultar = useCallback(() => pedirCompra(id), [id])
  const { datos, error, recargar } = useConsulta(consultar)

  if (error) return <EstadoError mensaje={mensaje(error)} reintentar={recargar} />
  if (!datos || String(datos.compra.id) !== id) {
    return (
      <div aria-busy="true" aria-label="Cargando compra" className="flex flex-col gap-4">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
      </div>
    )
  }
  // Lo registrado ya no se corrige: se ve.
  if (datos.compra.estado !== 'borrador') return <Navigate to={`/compras/${id}`} replace />

  return <Editor key={id} compra={datos.compra} />
}

export function PantallaEditor() {
  const { id } = useParams()

  if (id === undefined) return <Editor compra={undefined} />
  if (!/^\d+$/.test(id)) return <Navigate to="/compras" replace />

  return <Existente id={id} />
}
