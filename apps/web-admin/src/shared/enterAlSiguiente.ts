import type { KeyboardEvent } from 'react'

/** El Enter del lector nunca confirma: pasa al campo siguiente, y el último, al botón. */
export function enterAlSiguiente(evento: KeyboardEvent<HTMLFormElement>) {
  if (evento.key !== 'Enter' || !(evento.target instanceof HTMLInputElement)) return

  evento.preventDefault()
  const paradas = [...evento.currentTarget.querySelectorAll<HTMLElement>('input, button[type=submit]')]
  paradas[paradas.indexOf(evento.target) + 1]?.focus()
}
