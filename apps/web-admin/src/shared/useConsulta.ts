import { useEffect, useState } from 'react'

interface Hecha<T> {
  consultar: () => Promise<T>
  intento: number
  datos?: T
  error?: unknown
}

/**
 * Lee de la API y vuelve a leer cuando cambia `consultar` (memorizada con useCallback).
 * Las respuestas que llegan tarde se descartan. Mientras carga, `datos` es lo anterior.
 */
export function useConsulta<T>(consultar: () => Promise<T>) {
  const [intento, setIntento] = useState(0)
  const [hecha, setHecha] = useState<Hecha<T>>()

  useEffect(() => {
    let vigente = true
    consultar().then(
      (datos) => vigente && setHecha({ consultar, intento, datos }),
      (error: unknown) => vigente && setHecha({ consultar, intento, error }),
    )
    return () => {
      vigente = false
    }
  }, [consultar, intento])

  const cargando = hecha?.consultar !== consultar || hecha.intento !== intento
  const recargar = () => setIntento((n) => n + 1)

  return { datos: hecha?.datos, error: cargando ? undefined : hecha?.error, cargando, recargar }
}
