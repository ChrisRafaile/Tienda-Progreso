import { Printer } from 'lucide-react'
import type { Comprobante } from '@/features/comprobantes/tipos'
import { pedirTicket, pedirTicketPdf } from '@/features/venta/api'
import { imprimirHtml } from '@/features/venta/imprimirHtml'
import { pedirArchivo } from '@/shared/api'
import { guardarArchivo } from '@/shared/guardarArchivo'
import { Button } from '@/shared/ui/button'
import { useAccion } from '@/shared/useAccion'

const BOTON = 'min-w-11 px-2'

/** Imprimir y descargar un comprobante. Lo rechazado no se entrega: no lleva ticket. */
export function Archivos({ comprobante: c }: { comprobante: Comprobante }) {
  const { hacer, error, ocupado } = useAccion()
  const ruta = `/comprobantes/${c.id}`
  const nombre = `${c.serie}-${c.numero}`
  const rechazado = c.estado_sunat === 'rechazado'
  const bajar = (pedir: () => Promise<Blob>, archivo: string) => () => void hacer(async () => guardarArchivo(await pedir(), archivo))

  const descargas = [
    !rechazado && { texto: 'PDF', etiqueta: `PDF de ${nombre}`, accion: bajar(() => pedirTicketPdf(ruta), `${c.archivo}.pdf`) },
    c.tiene_xml && { texto: 'XML', etiqueta: `XML de ${nombre}`, accion: bajar(() => pedirArchivo(`${ruta}/xml`), `${c.archivo}.xml`) },
    c.tiene_cdr && { texto: 'CDR', etiqueta: `CDR de ${nombre}`, accion: bajar(() => pedirArchivo(`${ruta}/cdr`), `R-${c.archivo}.zip`) },
  ].filter((d) => d !== false)

  const imprimir = () => void hacer(async () => imprimirHtml((await pedirTicket(ruta)).html))

  return (
    <div className="flex flex-col items-end gap-1 max-sm:items-start">
      {/* En tableta, de dos en dos: en una línea la columna no entraría en la pantalla. */}
      <div className="grid grid-cols-[repeat(2,auto)] gap-1 max-sm:flex lg:flex">
        {!rechazado && (
          <Button variant="outline" className={BOTON} disabled={ocupado} aria-label={`Imprimir ${nombre}`} onClick={imprimir}>
            <Printer aria-hidden />
          </Button>
        )}
        {descargas.map((d) => (
          <Button key={d.texto} variant="outline" className={BOTON} disabled={ocupado} aria-label={d.etiqueta} onClick={d.accion}>
            {d.texto}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="max-w-48 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
