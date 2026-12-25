import { Download, Printer } from 'lucide-react'
import { useTicket } from '@/features/venta/useTicket'
import { Button } from '@/shared/ui/button'

interface Props {
  /** De dónde sale el ticket: `/ventas/12` o `/comprobantes/40`. */
  ruta: string
  nombre: string
  alMontar?: boolean
}

export function BotonesTicket({ ruta, nombre, alMontar = false }: Props) {
  const { imprimir, descargar, error, ocupado } = useTicket(ruta, nombre, alMontar)

  return (
    <div role="group" aria-label={`Ticket ${nombre}`} className="flex flex-col gap-2">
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
