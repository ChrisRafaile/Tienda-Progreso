import { useCallback } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { actualizarCliente, crearCliente, pedirCliente } from '@/features/clientes/api'
import { FormularioCliente } from '@/features/clientes/FormularioCliente'
import type { Cliente, DatosCliente } from '@/features/clientes/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function useGuardar(cliente: Cliente | undefined) {
  const navegar = useNavigate()
  const avisar = useAvisar()

  return async (datos: DatosCliente) => {
    if (cliente) {
      await actualizarCliente(cliente.id, datos)
      avisar('exito', 'Cambios guardados.')
    } else {
      const creado = await crearCliente(datos)
      avisar('exito', `Cliente «${creado.cliente.nombre}» registrado.`)
    }
    void navegar('/clientes', { replace: true })
  }
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando cliente" className="grid gap-4 rounded-lg border bg-surface p-5 md:grid-cols-2">
      <Skeleton className="h-7 w-48 md:col-span-2" />
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="flex flex-col gap-1">
          <Skeleton className="w-24" />
          <Skeleton className="h-11" />
        </div>
      ))}
    </div>
  )
}

const mensaje = (error: unknown) =>
  error instanceof ErrorApi && error.estado === 404 ? 'Ese cliente no existe.' : mensajeDe(error)

function Existente({ id }: { id: string }) {
  const consultar = useCallback(() => pedirCliente(id), [id])
  const { datos, error, cargando, recargar } = useConsulta(consultar)
  const guardar = useGuardar(datos?.cliente)

  if (error) return <EstadoError mensaje={mensaje(error)} reintentar={recargar} />
  if (cargando || !datos) return <Cargando />

  return <FormularioCliente key={id} cliente={datos.cliente} onGuardar={guardar} />
}

function Nuevo() {
  return <FormularioCliente cliente={undefined} onGuardar={useGuardar(undefined)} />
}

export function PantallaCliente() {
  const { id } = useParams()

  if (id === undefined) return <Nuevo />
  if (!/^\d+$/.test(id)) return <Navigate to="/clientes" replace />

  return <Existente id={id} />
}
