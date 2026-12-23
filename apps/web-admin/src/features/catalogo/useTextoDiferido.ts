import { useEffect, useRef, useState } from 'react'

const ESPERA_MS = 250

/** Texto de un campo que avisa al dejar de escribir. `inicial` es lo que ya está aplicado. */
export function useTextoDiferido(inicial: string, onCambio?: (texto: string) => void) {
  const [texto, setTexto] = useState(inicial)
  const [previo, setPrevio] = useState(inicial)
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined)

  // La búsqueda cambió desde fuera (botón «Limpiar», atrás del navegador).
  if (inicial !== previo) {
    setPrevio(inicial)
    if (inicial !== texto.trim()) setTexto(inicial)
  }

  useEffect(() => () => clearTimeout(reloj.current), [])

  function escribir(valor: string, espera = ESPERA_MS) {
    setTexto(valor)
    clearTimeout(reloj.current)
    if (onCambio) reloj.current = setTimeout(() => onCambio(valor.trim()), espera)
  }

  return { texto, escribir, detener: () => clearTimeout(reloj.current) }
}
