import { useCallback, useState } from 'react'
import { enlazarEquivalente, listarEquivalentes, quitarEquivalente } from '@/features/catalogo/api'
import type { Repuesto } from '@/features/catalogo/tipos'
import { mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { useConsulta } from '@/shared/useConsulta'

export function useEquivalencias(id: number) {
  const consultar = useCallback(() => listarEquivalentes(id), [id])
  const consulta = useConsulta(consultar)
  const avisar = useAvisar()
  const [ocupado, setOcupado] = useState(false)

  /** Falle o no, la lista se vuelve a leer: puede que otra persona la haya cambiado. */
  async function cambiar(accion: () => Promise<unknown>, exito: string) {
    setOcupado(true)
    try {
      await accion()
      avisar('exito', exito)
    } catch (error) {
      avisar('error', mensajeDe(error))
    }
    consulta.recargar()
    setOcupado(false)
  }

  return {
    ...consulta,
    ocupado,
    enlazar: (otro: Repuesto) => void cambiar(() => enlazarEquivalente(id, otro.id), 'Equivalencia añadida.'),
    quitar: (otro: Repuesto) => void cambiar(() => quitarEquivalente(id, otro.id), 'Equivalencia quitada.'),
  }
}
