import { useEffect } from 'react'

/**
 * El lector escribe donde esté el foco y termina con Enter: sobre un botón, lo pulsaría. Lo que se
 * teclea fuera de un campo va al buscador, y la lectura entera cae ahí.
 */
export function useLecturaAlBuscador(enfocar: () => void) {
  useEffect(() => {
    function alTeclear(evento: KeyboardEvent) {
      const escribe = evento.key.length === 1 && evento.key !== ' ' && !evento.ctrlKey && !evento.metaKey && !evento.altKey
      if (!escribe || (evento.target instanceof Element && evento.target.closest('input, select, textarea'))) return
      enfocar()
    }
    window.addEventListener('keydown', alTeclear)

    return () => window.removeEventListener('keydown', alTeclear)
  }, [enfocar])
}
