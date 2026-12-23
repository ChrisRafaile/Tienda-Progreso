import type { KeyboardEvent } from 'react'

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
