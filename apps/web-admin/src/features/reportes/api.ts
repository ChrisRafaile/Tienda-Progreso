import type { PaginaDias, Rango, Resumen } from '@/features/reportes/tipos'
import { pedir } from '@/shared/api'

/** Sin fechas, la API responde con lo que va del mes. */
const consulta = ({ desde, hasta }: Rango) => new URLSearchParams(Object.entries({ desde, hasta }).filter(([, valor]) => valor))

export const resumirVentas = (rango: Rango) => pedir<Resumen>(`/reportes/ventas?${consulta(rango)}`)

export function ventasPorDia(rango: Rango, pagina: number) {
  const parametros = consulta(rango)
  parametros.set('page', String(pagina))

  return pedir<PaginaDias>(`/reportes/ventas/por-dia?${parametros}`)
}
