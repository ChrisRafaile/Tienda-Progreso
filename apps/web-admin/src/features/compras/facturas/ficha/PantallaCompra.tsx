import { ArrowLeft } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { pedirCompra } from '@/features/compras/facturas/api'
import { AnulacionCompra } from '@/features/compras/facturas/ficha/Anulacion'
import { AvisosPrecio } from '@/features/compras/facturas/ficha/AvisosPrecio'
import { AccionesBorrador } from '@/features/compras/facturas/ficha/Borrador'
import { Cabecera, Totales } from '@/features/compras/facturas/ficha/Cabecera'
import { LineasCompra } from '@/features/compras/facturas/ficha/LineasCompra'
import { Registro } from '@/features/compras/facturas/ficha/Registro'
import type { FichaCompra } from '@/features/compras/facturas/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

const mensaje = (error: unknown) =>
  error instanceof ErrorApi && error.estado === 404 ? 'Esa compra no existe.' : mensajeDe(error)

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando compra" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-40 rounded-lg" />
      <Skeleton className="ml-auto h-24 w-64 rounded-lg" />
    </div>
  )
}

function Ficha({ ficha, rol, recargar }: { ficha: FichaCompra; rol: Rol; recargar: () => void }) {
  const { compra, ingresos_pendientes } = ficha
  const titulo = useRef<HTMLHeadingElement>(null)

  // El botón usado desaparece: el foco va al título, que dice en qué quedó.
  function hecho() {
    titulo.current?.focus()
    recargar()
  }

  return (
    <div className="flex flex-col gap-4">
      <Cabecera compra={compra} tituloRef={titulo} />
      {compra.estado === 'borrador' && <AccionesBorrador compra={compra} />}
      {compra.estado !== 'anulada' && <AvisosPrecio lineas={compra.lineas} />}
      <LineasCompra compra={compra} />
      <Totales compra={compra} />
      {compra.estado === 'borrador' && <Registro compra={compra} pendientes={ingresos_pendientes} onHecho={hecho} />}
      {compra.estado === 'registrada' && rol === 'admin' && <AnulacionCompra compra={compra} onHecho={hecho} />}
    </div>
  )
}

function Cargada({ id, rol }: { id: string; rol: Rol }) {
  const consultar = useCallback(() => pedirCompra(id), [id])
  const { datos, error, recargar } = useConsulta(consultar)

  if (error) return <EstadoError mensaje={mensaje(error)} reintentar={recargar} />
  // Al releer la misma compra se sigue viendo; al cambiar de compra, no la anterior.
  if (!datos || String(datos.compra.id) !== id) return <Cargando />

  return <Ficha key={id} ficha={datos} rol={rol} recargar={recargar} />
}

export function PantallaCompra({ rol }: { rol: Rol }) {
  const { id = '' } = useParams()

  if (!/^\d+$/.test(id)) return <Navigate to="/compras" replace />

  return (
    <div className="flex flex-col gap-3">
      <Link to="/compras" className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden className="size-4" />
        Compras
      </Link>
      <Cargada id={id} rol={rol} />
    </div>
  )
}
