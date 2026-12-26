import type { Rango } from '@/features/reportes/tipos'

/** Las dos pantallas guardan sus fechas igual, y así pasan de una a otra. */
export const leerRango = (parametros: URLSearchParams): Rango => ({
  desde: parametros.get('desde') ?? '',
  hasta: parametros.get('hasta') ?? '',
})

export function escribirRango(parametros: URLSearchParams, { desde, hasta }: Rango) {
  if (desde) parametros.set('desde', desde)
  if (hasta) parametros.set('hasta', hasta)

  return parametros
}
