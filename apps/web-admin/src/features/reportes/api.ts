import type { FiltrosMargen, Margen, PaginaDias, PaginaVendidos, Rango, Resumen } from '@/features/reportes/tipos'
import { pedir, pedirArchivo } from '@/shared/api'

/** Lo vacío no se manda: sin fechas, la API responde con lo que va del mes. */
const consulta = (filtros: object) => new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor))

export const resumirVentas = ({ desde, hasta }: Rango) => pedir<Resumen>(`/reportes/ventas?${consulta({ desde, hasta })}`)

export const ventasPorDia = ({ desde, hasta }: Rango, pagina: number) =>
  pedir<PaginaDias>(`/reportes/ventas/por-dia?${consulta({ desde, hasta, page: String(pagina) })}`)

export const pedirCsv = ({ desde, hasta }: Rango) => pedirArchivo(`/reportes/ventas/csv?${consulta({ desde, hasta })}`)

export const resumirMargen = (filtros: FiltrosMargen) => pedir<Margen>(`/reportes/margen?${consulta(filtros)}`)

export const masVendidos = (filtros: FiltrosMargen & { agrupar: string; orden: string; page: string }) =>
  pedir<PaginaVendidos>(`/reportes/margen/productos?${consulta(filtros)}`)
