import { dinero } from '@/features/catalogo/formato'
import { BotonesTicket } from '@/features/venta/BotonesTicket'
import { ReemitirNota } from '@/features/venta/historial/ReemitirNota'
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

interface Props {
  notas: NotaCredito[]
  esAdmin: boolean
  recargar: () => void
}

const nombreDe = (nota: NotaCredito) => `${nota.serie}-${nota.numero}`

function Nota({ nota, notas, esAdmin, recargar }: Props & { nota: NotaCredito }) {
  const nombre = nombreDe(nota)
  const anterior = notas.find((n) => n.id === nota.reemplaza_id)
  const siguiente = notas.find((n) => n.reemplaza_id === nota.id)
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
        {anterior ? `Reemplaza a ${nombreDe(anterior)}` : devolucion(nota)} · <span className={cn(rechazada && 'font-semibold text-destructive')}>{ESTADOS_SUNAT[nota.estado_sunat]}</span>
      </p>
      {nota.rechazo && <p className="text-sm break-words text-muted-foreground">Motivo del rechazo: {nota.rechazo}</p>}
      {siguiente && <p className="text-sm font-medium text-foreground">Reemplazada por {nombreDe(siguiente)}</p>}
      {esAdmin && rechazada && !siguiente && <ReemitirNota nota={nota} nombre={nombre} onHecho={recargar} />}
      {esAdmin && !rechazada && <BotonesTicket ruta={`/comprobantes/${nota.id}`} nombre={nombre} />}
    </li>
  )
}

export function Notas(props: Props) {
  if (props.notas.length === 0) return null

  return (
    <Seccion titulo="Notas de crédito">
      <ul className="divide-y">
        {props.notas.map((n) => (
          <Nota key={n.id} nota={n} {...props} />
        ))}
      </ul>
    </Seccion>
  )
}
