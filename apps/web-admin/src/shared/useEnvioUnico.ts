import { useState } from 'react'
import { ErrorApi, nuevaClave } from '@/shared/api'
import { useEnvio } from '@/shared/useEnvio'

/** Sin respuesta no se sabe si llegó: hay que decir que reintentar es seguro. */
const sinConfirmar = (error: unknown) =>
  error instanceof ErrorApi && error.estado === 0
    ? new ErrorApi(0, `${error.message} Reintenta desde este formulario: no se duplicará.`)
    : error

/** Como `useEnvio`, para lo que no puede entrar dos veces: una clave por formulario. */
export function useEnvioUnico<E extends HTMLElement = HTMLFormElement>(
  accion: (formulario: HTMLFormElement, clave: string) => Promise<void>,
) {
  const [clave] = useState(nuevaClave)

  return useEnvio<E>(async (formulario) => {
    try {
      await accion(formulario, clave)
    } catch (error) {
      throw sinConfirmar(error)
    }
  })
}
