import { type FormEvent, useState } from 'react'
import { aDecimal } from '@/features/catalogo/formato'
import { cobrar } from '@/features/venta/api'
import { repartir, resto } from '@/features/venta/cuenta'
import { type LineaVenta, type Medio, type Pagos, SIN_PAGOS, type VentaCobrada } from '@/features/venta/tipos'
import { ErrorApi } from '@/shared/api'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

export interface DatosCobro {
  lineas: LineaVenta[]
  total: number
  /** Por qué las líneas todavía no se pueden cobrar. */
  bloqueo: string | undefined
  onCobrada: (venta: VentaCobrada) => void
  /** Lo que la API rechazó, por repuesto. */
  onRechazo: (porRepuesto: Record<number, string>) => void
}

const porRepuesto = (lineas: LineaVenta[], campos: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(campos).flatMap(([campo, mensaje]) => {
      const linea = lineas[Number(/^lineas\.(\d+)\./.exec(campo)?.[1] ?? -1)]

      return linea ? [[linea.id, mensaje]] : []
    }),
  )

const enviables = (lineas: LineaVenta[]) =>
  lineas.map((l) => ({
    repuesto_id: l.id,
    cantidad: aDecimal(l.cantidad.trim()),
    precio_unitario: l.precio,
    descuento: aDecimal(l.rebaja.trim()) || '0',
  }))

/** Los pagos y el envío. Una clave por venta: repetir el envío no cobra dos veces. */
export function useCobro({ lineas, total, bloqueo, onCobrada, onRechazo }: DatosCobro) {
  const [escritos, setEscritos] = useState<Pagos>(SIN_PAGOS)
  const [intentado, setIntentado] = useState(false)
  const reparto = repartir(total, escritos)

  const envio = useEnvioUnico(async (_, clave) => {
    onRechazo({})
    try {
      onCobrada(await cobrar({ lineas: enviables(lineas), pagos: reparto.pagos }, clave))
    } catch (error) {
      if (error instanceof ErrorApi) onRechazo(porRepuesto(lineas, error.campos))
      throw error
    }
  })

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setIntentado(true)
    if (!bloqueo && !reparto.problema) void envio.enviar(evento)
  }

  function escribir(medio: Medio, valor: string) {
    setIntentado(false)
    setEscritos((previos) => ({ ...previos, [medio]: valor }))
  }

  return {
    ...envio,
    enviar,
    escritos,
    escribir,
    reparto,
    completar: (medio: Medio) => escribir(medio, resto(total, escritos, medio)),
    problema: intentado ? (bloqueo ?? reparto.problema) : undefined,
  }
}
