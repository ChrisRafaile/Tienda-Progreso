import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import type { FiltroAuto } from '@/features/catalogo/tipos'
import { leerAuto, puestos } from '@/features/catalogo/vehiculo/filtroAuto'

interface Cambios {
  q?: string
  pagina?: number
  inactivos?: boolean
  /** Solo lo que cambia del vehículo. */
  auto?: Partial<FiltroAuto>
}

function leerFiltros(parametros: URLSearchParams) {
  return {
    q: parametros.get('q') ?? '',
    pagina: Number(parametros.get('pagina')) || 1,
    inactivos: parametros.has('inactivos'),
    auto: leerAuto(parametros),
  }
}

/** La búsqueda, la página y los filtros viven en la dirección: volver atrás los conserva. */
export function useFiltros() {
  const [parametros, setParametros] = useSearchParams()
  const filtros = useMemo(() => leerFiltros(parametros), [parametros])
  // Lo último aplicado, aunque la pantalla aún no se haya redibujado: los campos con
  // espera pueden vencer casi a la vez y el segundo no debe pisar al primero.
  const ultimos = useRef(parametros)

  useEffect(() => {
    ultimos.current = parametros
  }, [parametros])

  function filtrar(cambios: Cambios) {
    const antes = leerFiltros(ultimos.current)
    const nuevo = { ...antes, pagina: 1, ...cambios, auto: { ...antes.auto, ...cambios.auto } }
    ultimos.current = new URLSearchParams({
      ...(nuevo.q && { q: nuevo.q }),
      ...(nuevo.pagina > 1 && { pagina: String(nuevo.pagina) }),
      ...(nuevo.inactivos && { inactivos: '1' }),
      ...puestos(nuevo.auto),
    })
    setParametros(ultimos.current, { replace: true })
  }

  return { ...filtros, filtrar }
}
