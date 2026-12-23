import type { KeyboardEvent } from 'react'

/** El Enter del lector nunca confirma: pasa al campo siguiente, y el último, al botón. */
export function enterAlSiguiente(evento: KeyboardEvent<HTMLElement>, alFinal?: () => void) {
  if (evento.key !== 'Enter' || !(evento.target instanceof HTMLInputElement)) return

  evento.preventDefault()
  const paradas = [...evento.currentTarget.querySelectorAll<HTMLElement>('input, button[type=submit]')]
  const siguiente = paradas[paradas.indexOf(evento.target) + 1]
  if (siguiente) siguiente.focus()
  else alFinal?.()
}
