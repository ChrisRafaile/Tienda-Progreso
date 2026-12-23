import { type KeyboardEvent, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { listarRepuestos } from '@/features/catalogo/api'
import { leerAuto, puestos } from '@/features/catalogo/vehiculo/filtroAuto'

/** Enter en el buscador: con un solo resultado abre su ficha; si no, muestra la lista. */
export function useAbrirBusqueda() {
  const navegar = useNavigate()
  const [parametros] = useSearchParams()
  const ultima = useRef(0)

  return async (texto: string) => {
    const q = texto.trim()
    const inactivos = parametros.has('inactivos')
    const auto = leerAuto(parametros)
    const turno = ++ultima.current
    // Si la consulta falla, la lista muestra el error y deja reintentar.
    const hallado = q ? await listarRepuestos({ q, inactivos, auto }).catch(() => undefined) : undefined
    if (turno !== ultima.current) return

    const unico = hallado?.total === 1 ? hallado.repuestos[0] : undefined
    if (unico) return void navegar(`/catalogo/${unico.id}`)

    const lista = new URLSearchParams({ ...(q && { q }), ...(inactivos && { inactivos: '1' }), ...puestos(auto) })
    void navegar({ pathname: '/catalogo', search: lista.toString() })
  }
}

/** Flechas arriba y abajo entre el buscador y los resultados (`data-parada`). */
export function moverEntreResultados(evento: KeyboardEvent<HTMLElement>) {
  const paso = { ArrowDown: 1, ArrowUp: -1 }[evento.key]
  if (!paso) return

  const paradas = [...evento.currentTarget.querySelectorAll<HTMLElement>('[data-parada]')]
  const actual = paradas.indexOf(evento.target as HTMLElement)
  if (actual < 0) return

  evento.preventDefault()
  paradas[Math.max(0, Math.min(actual + paso, paradas.length - 1))]?.focus()
}
