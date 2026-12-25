import { useCallback, useEffect, useRef } from 'react'
import { pedirTicket, pedirTicketPdf } from '@/features/venta/api'
import { imprimirHtml } from '@/features/venta/imprimirHtml'
import { guardarArchivo } from '@/shared/guardarArchivo'
import { useAccion } from '@/shared/useAccion'

/** El ticket de un comprobante. Recién cobrado se imprime solo, una vez, y se puede repetir. */
export function useTicket(ruta: string, nombre: string, alMontar: boolean) {
  const { hacer, error, ocupado } = useAccion()
  const yaImpreso = useRef(false)

  const imprimir = useCallback(() => hacer(async () => imprimirHtml((await pedirTicket(ruta)).html)), [hacer, ruta])

  useEffect(() => {
    if (!alMontar || yaImpreso.current) return
    yaImpreso.current = true
    void imprimir()
  }, [alMontar, imprimir])

  return { imprimir, error, ocupado, descargar: () => hacer(async () => guardarArchivo(await pedirTicketPdf(ruta), `${nombre}.pdf`)) }
}
