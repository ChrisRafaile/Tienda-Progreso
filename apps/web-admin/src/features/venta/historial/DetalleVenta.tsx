import { ArrowLeft } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { AnulacionVenta } from '@/features/venta/historial/AnulacionVenta'
import { verVenta } from '@/features/venta/historial/api'
import { porDevolver } from '@/features/venta/historial/devolucion'
import { LineasVendidas } from '@/features/venta/historial/LineasVendidas'
import { NotaCredito } from '@/features/venta/historial/NotaCredito'
import { Notas } from '@/features/venta/historial/Notas'
import { Resumen } from '@/features/venta/historial/Resumen'
import type { Venta } from '@/features/venta/historial/tipos'
import { NOMBRES_COMPROBANTE } from '@/features/venta/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { fechaHora } from '@/shared/fecha'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

const mensaje = (error: unknown) => (error instanceof ErrorApi && error.estado === 404 ? 'Esa venta no existe.' : mensajeDe(error))

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando venta" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-40 rounded-lg" />
      <Skeleton className="h-28 rounded-lg" />
    </div>
  )
}

/** Con comprobante se corrige con nota de crédito; sin él, anulando la venta. */
function Correccion({ venta, onHecho, onCancelar }: { venta: Venta; onHecho: () => void; onCancelar: () => void }) {
  if (venta.comprobante && venta.comprobante.estado_sunat !== 'rechazado') {
    const queda = venta.lineas.some((l) => porDevolver(l) > 0)

    return queda ? <NotaCredito venta={venta} onHecho={onHecho} onCancelar={onCancelar} /> : null
  }

  return venta.notas.length === 0 ? <AnulacionVenta venta={venta} onHecho={onHecho} onCancelar={onCancelar} /> : null
}

function Ficha({ venta, esAdmin, recargar }: { venta: Venta; esAdmin: boolean; recargar: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null)

  // El botón usado desaparece: el foco va al título.
  function hecho() {
    titulo.current?.focus()
    recargar()
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 ref={titulo} tabIndex={-1} className="dato text-xl font-semibold tracking-tight text-foreground">
          Venta n.° {venta.id}
        </h1>
        <p className="text-sm text-muted-foreground">
          {fechaHora(venta.fecha)} · Vendió {venta.vendedor}
          {venta.comprobante && ` · ${NOMBRES_COMPROBANTE[venta.comprobante.tipo]} ${venta.comprobante.serie}-${venta.comprobante.numero}`}
        </p>
      </div>
      {venta.estado === 'anulada' && venta.anulada_en && (
        <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          <strong>Anulada</strong> el {fechaHora(venta.anulada_en)}: {venta.anulada_motivo}
        </p>
      )}
      <LineasVendidas lineas={venta.lineas} />
      <Resumen venta={venta} />
      <Notas notas={venta.notas} esAdmin={esAdmin} recargar={hecho} />
      {venta.estado === 'completada' && esAdmin && <Correccion venta={venta} onHecho={hecho} onCancelar={recargar} />}
    </div>
  )
}

function Cargada({ id, esAdmin }: { id: string; esAdmin: boolean }) {
  const consultar = useCallback(() => verVenta(id), [id])
  const { datos, error, recargar } = useConsulta(consultar)

  if (error) return <EstadoError mensaje={mensaje(error)} reintentar={recargar} />
  // Al releer la misma venta se sigue viendo; al cambiar de venta, no la anterior.
  if (!datos || String(datos.venta.id) !== id) return <Cargando />

  return <Ficha key={id} venta={datos.venta} esAdmin={esAdmin} recargar={recargar} />
}

export function DetalleVenta({ esAdmin }: { esAdmin: boolean }) {
  const { id = '' } = useParams()

  if (!/^\d+$/.test(id)) return <Navigate to="/ventas" replace />

  return (
    <div className="flex flex-col gap-3">
      <Link to="/ventas" className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden className="size-4" />
        Ventas
      </Link>
      <Cargada id={id} esAdmin={esAdmin} />
    </div>
  )
}
