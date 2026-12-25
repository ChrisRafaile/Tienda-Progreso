import { CircleCheck, Download, Printer } from 'lucide-react'
import { dinero } from '@/features/catalogo/formato'
import type { VentaCobrada } from '@/features/venta/tipos'
import { useTicket } from '@/features/venta/useTicket'
import { Button } from '@/shared/ui/button'

const NOMBRES = { '01': 'Factura', '03': 'Boleta' } as const

function Ticket({ venta, comprobante }: { venta: number; comprobante: NonNullable<VentaCobrada['venta']['comprobante']> }) {
  const archivo = `${comprobante.serie}-${comprobante.numero}`
  const { imprimir, descargar, error, ocupado } = useTicket(venta, archivo)

  return (
    <div className="mt-2 flex flex-col gap-2 border-t pt-3">
      <p className="dato text-sm font-semibold text-foreground">{`${NOMBRES[comprobante.tipo]} ${archivo}`}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={ocupado} onClick={() => void imprimir()}>
          <Printer aria-hidden />
          Imprimir ticket
        </Button>
        <Button variant="outline" disabled={ocupado} onClick={() => void descargar()}>
          <Download aria-hidden />
          Descargar PDF
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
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
