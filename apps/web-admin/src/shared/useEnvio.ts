import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ErrorApi, mensajeDe } from '@/shared/api'

/** El envío de un formulario: estado, errores por campo y foco en el primero rechazado. */
export function useEnvio<E extends HTMLElement = HTMLFormElement>(accion: (formulario: HTMLFormElement) => Promise<void>) {
  const [error, setError] = useState<Error>()
  const [enviando, setEnviando] = useState(false)
  // El formulario, o lo que lo envuelve si hay campos fuera de él.
  const formulario = useRef<E>(null)

  // En móvil el campo rechazado puede quedar fuera de la pantalla.
  useEffect(() => formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), [error])

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = evento.currentTarget
    setError(undefined)
    setEnviando(true)
    try {
      await accion(campos)
    } catch (fallo) {
      setError(fallo as Error)
    }
    setEnviando(false)
  }

  const errores = error instanceof ErrorApi ? error.campos : {}
  const general = error && (Object.keys(errores).length > 0 ? 'Revisa los campos marcados.' : mensajeDe(error))

  return { formulario, enviar, enviando, errores, general }
}
