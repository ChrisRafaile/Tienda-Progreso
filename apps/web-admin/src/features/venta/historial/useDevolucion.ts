import { useState } from 'react'
import { emitirNota } from '@/features/venta/historial/api'
import { enSusCampos, leerDevolucion } from '@/features/venta/historial/devolucion'
import type { Venta } from '@/features/venta/historial/tipos'
import type { Medio } from '@/features/venta/tipos'
import { ErrorApi } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

/** Lo que se está devolviendo y su envío. */
export function useDevolucion(venta: Venta, onHecho: () => void) {
  const avisar = useAvisar()
  const [escritos, setEscritos] = useState<Record<number, string>>({})
  const [medio, setMedio] = useState<Medio | ''>('')
  const lectura = leerDevolucion(venta.lineas, escritos)
  const anula = lectura.entera && venta.caja_abierta
  // En efectivo se redondea a favor del cliente: no hay monedas de un céntimo.
  const aDevolver = !anula && medio === 'efectivo' ? Math.ceil(lectura.total / 10) * 10 : lectura.total

  const envio = useEnvioUnico(async (campos, clave) => {
    if (Object.keys(lectura.errores).length > 0) throw new ErrorApi(422, 'Revisa los campos marcados.', lectura.errores)
    if (lectura.enviables.length === 0) throw new ErrorApi(422, 'Escribe cuánto se devuelve.')
    const motivo = String(new FormData(campos).get('motivo') ?? '').trim()
    const datos = { lineas: lectura.enviables, motivo, ...(!anula && medio && { devolucion_medio: medio }) }
    try {
      const { nota } = await emitirNota(venta.id, datos, clave)
      avisar('exito', `Nota de crédito ${nota.serie}-${nota.numero} emitida.`)
      onHecho()
    } catch (error) {
      throw enSusCampos(error, lectura.enviables)
    }
  })

  return { ...envio, escritos, setEscritos, medio, setMedio, anula, aDevolver }
}
