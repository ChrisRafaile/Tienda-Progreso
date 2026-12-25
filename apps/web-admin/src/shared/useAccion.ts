import { useCallback, useState } from 'react'
import { mensajeDe } from '@/shared/api'

/** Un botón que pide algo: ocupado mientras tanto y con su error si falla. */
export function useAccion() {
  const [error, setError] = useState<string>()
  const [ocupado, setOcupado] = useState(false)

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

  return { hacer, error, ocupado }
}
