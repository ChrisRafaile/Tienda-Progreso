import { useCallback, useEffect, useRef, useState } from 'react'
import { pedirTicket, pedirTicketPdf } from '@/features/venta/api'
import { imprimirHtml } from '@/features/venta/imprimirHtml'
import { mensajeDe } from '@/shared/api'
import { guardarArchivo } from '@/shared/guardarArchivo'

/** El ticket de un comprobante. Recién cobrado se imprime solo, una vez, y se puede repetir. */
export function useTicket(ruta: string, nombre: string, alMontar: boolean) {
  const [error, setError] = useState<string>()
  const [ocupado, setOcupado] = useState(false)
  const yaImpreso = useRef(false)

  const hacer = useCallback(async (accion: () => Promise<void>) => {
    setError(undefined)
    setOcupado(true)
    try {
      await accion()
    } catch (fallo) {
      setError(mensajeDe(fallo))
    }
    setOcupado(false)
  }, [])

  const imprimir = useCallback(() => hacer(async () => imprimirHtml((await pedirTicket(ruta)).html)), [hacer, ruta])

  useEffect(() => {
    if (!alMontar || yaImpreso.current) return
    yaImpreso.current = true
    void imprimir()
  }, [alMontar, imprimir])

  return { imprimir, error, ocupado, descargar: () => hacer(async () => guardarArchivo(await pedirTicketPdf(ruta), `${nombre}.pdf`)) }
}
