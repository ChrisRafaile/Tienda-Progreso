import { CircleCheck } from 'lucide-react'
import { dinero } from '@/features/catalogo/formato'
import { BotonesTicket } from '@/features/venta/BotonesTicket'
import { NOMBRES_COMPROBANTE, type VentaCobrada } from '@/features/venta/tipos'

function Ticket({ venta, comprobante }: { venta: number; comprobante: NonNullable<VentaCobrada['venta']['comprobante']> }) {
  const archivo = `${comprobante.serie}-${comprobante.numero}`

  return (
    <div className="mt-2 flex flex-col gap-2 border-t pt-3">
      <p className="dato text-sm font-semibold text-foreground">{`${NOMBRES_COMPROBANTE[comprobante.tipo]} ${archivo}`}</p>
      <BotonesTicket ruta={`/ventas/${venta}`} nombre={archivo} alMontar />
    </div>
  )
}

export function VentaHecha({ venta, vuelto }: VentaCobrada) {
  return (
    <div ref={(nodo) => nodo?.scrollIntoView?.({ block: 'nearest' })} role="status" className="flex scroll-mt-20 flex-col gap-1 rounded-lg border border-success bg-surface p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <CircleCheck aria-hidden className="size-4 text-success" />
        {`Venta n.° ${venta.id} cobrada: ${dinero(venta.total)}`}
      </p>
      <p className="dato text-3xl font-semibold text-success">{Number(vuelto) > 0 ? `Vuelto ${dinero(vuelto)}` : 'Sin vuelto'}</p>
      {venta.comprobante && <Ticket venta={venta.id} comprobante={venta.comprobante} />}
    </div>
  )
}
