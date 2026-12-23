import { useState } from 'react'
import { mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'

/** Una acción con aviso. Falle o no, se vuelve a leer: puede que otra persona lo haya cambiado. */
export function useCambio(recargar: () => void) {
  const avisar = useAvisar()
  const [ocupado, setOcupado] = useState(false)

  async function cambiar(accion: () => Promise<unknown>, exito: string) {
    setOcupado(true)
    try {
      await accion()
      avisar('exito', exito)
    } catch (error) {
      avisar('error', mensajeDe(error))
    }
    recargar()
    setOcupado(false)
  }

  return { ocupado, cambiar: (accion: () => Promise<unknown>, exito: string) => void cambiar(accion, exito) }
}
