import { dinero } from '@/features/catalogo/formato'
import { BotonesTicket } from '@/features/venta/BotonesTicket'
import type { NotaCredito } from '@/features/venta/historial/tipos'
import { MEDIOS } from '@/features/venta/tipos'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { Seccion } from '@/shared/ui/seccion'

const ESTADOS_SUNAT = {
  pendiente: 'Por enviar a SUNAT',
  enviado: 'Enviada a SUNAT',
  aceptado: 'Aceptada por SUNAT',
  observado: 'Aceptada con observaciones',
  rechazado: 'Rechazada por SUNAT',
  baja: 'De baja',
}

function devolucion(nota: NotaCredito) {
  if (!nota.devolucion_medio) return 'Venta anulada: el cobro salió del arqueo'
  const por = nota.devolucion_medio === 'efectivo' ? 'en efectivo' : `por ${MEDIOS[nota.devolucion_medio]}`

  return `Devuelto ${dinero(nota.devolver)} ${por}`
}

function Nota({ nota, esAdmin }: { nota: NotaCredito; esAdmin: boolean }) {
  const nombre = `${nota.serie}-${nota.numero}`
  const rechazada = nota.estado_sunat === 'rechazado'

  return (
    <li className="flex flex-col gap-1 p-4">
      <p className="dato flex flex-wrap items-baseline justify-between gap-2 font-semibold text-foreground">
        <span>{nombre}</span>
        <span>{dinero(nota.total)}</span>
      </p>
      <p className="text-sm text-muted-foreground">
        {fechaHora(nota.fecha)} · {nota.motivo}
      </p>
      <p className="text-sm text-muted-foreground">
        {devolucion(nota)} · <span className={cn(rechazada && 'font-semibold text-destructive')}>{ESTADOS_SUNAT[nota.estado_sunat]}</span>
      </p>
      {rechazada && <p className="text-sm text-destructive">La mercadería y el dinero ya se movieron: falta volver a emitir el documento.</p>}
      {esAdmin && !rechazada && <BotonesTicket ruta={`/comprobantes/${nota.id}`} nombre={nombre} />}
    </li>
  )
}

export function Notas({ notas, esAdmin }: { notas: NotaCredito[]; esAdmin: boolean }) {
  if (notas.length === 0) return null

  return (
    <Seccion titulo="Notas de crédito">
      <ul className="divide-y">
        {notas.map((n) => (
          <Nota key={n.id} nota={n} esAdmin={esAdmin} />
        ))}
      </ul>
    </Seccion>
  )
}
