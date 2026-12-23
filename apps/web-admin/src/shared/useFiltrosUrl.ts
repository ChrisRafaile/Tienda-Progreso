import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'

export interface FiltrosBase {
  q: string
  pagina: number
  inactivos: boolean
}

export const leerBase = (parametros: URLSearchParams): FiltrosBase => ({
  q: parametros.get('q') ?? '',
  pagina: Number(parametros.get('pagina')) || 1,
  inactivos: parametros.has('inactivos'),
})

export function escribirBase({ q, pagina, inactivos }: FiltrosBase) {
  const parametros = new URLSearchParams()
  if (q) parametros.set('q', q)
  if (pagina > 1) parametros.set('pagina', String(pagina))
  if (inactivos) parametros.set('inactivos', '1')

  return parametros
}

/**
 * La búsqueda, la página y los filtros viven en la dirección: volver atrás los conserva.
 * `leer` y `escribir` deben ser funciones fijas. Todo cambio que no sea de página vuelve a la 1.
 */
export function useFiltrosUrl<T extends FiltrosBase>(
  leer: (parametros: URLSearchParams) => T,
  escribir: (filtros: T) => URLSearchParams,
) {
  const [parametros, setParametros] = useSearchParams()
  const filtros = useMemo(() => leer(parametros), [leer, parametros])
  // Lo último aplicado, aunque la pantalla aún no se haya redibujado: los campos con
  // espera pueden vencer casi a la vez y el segundo no debe pisar al primero.
  const ultimos = useRef(parametros)

  useEffect(() => {
    ultimos.current = parametros
  }, [parametros])

  function filtrar(cambios: Partial<T>) {
    ultimos.current = escribir({ ...leer(ultimos.current), pagina: 1, ...cambios })
    setParametros(ultimos.current, { replace: true })
  }

  return { ...filtros, filtrar }
}
