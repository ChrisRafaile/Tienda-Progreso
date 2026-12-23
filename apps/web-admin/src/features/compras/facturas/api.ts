import type { DatosCompra, FichaCompra, PaginaCompras } from '@/features/compras/facturas/tipos'
import { pedir } from '@/shared/api'

export const listarCompras = (consulta: string) => pedir<PaginaCompras>(consulta ? `/compras?${consulta}` : '/compras')

export const pedirCompra = (id: string) => pedir<FichaCompra>(`/compras/${id}`)

export const crearCompra = (datos: DatosCompra, clave: string) =>
  pedir<FichaCompra>('/compras', { metodo: 'POST', cuerpo: datos, clave })

export const reemplazarCompra = (id: number, datos: DatosCompra) =>
  pedir<FichaCompra>(`/compras/${id}`, { metodo: 'PUT', cuerpo: datos })

export const borrarCompra = (id: number) => pedir<undefined>(`/compras/${id}`, { metodo: 'DELETE' })

export const registrarCompra = (id: number, decisiones: { regularizar: number[]; dejar_pendientes: number[] }, clave: string) =>
  pedir<FichaCompra>(`/compras/${id}/registro`, { metodo: 'POST', cuerpo: decisiones, clave })

export const anularCompra = (id: number, motivo: string, clave: string) =>
  pedir<FichaCompra>(`/compras/${id}/anulacion`, { metodo: 'POST', cuerpo: { motivo }, clave })
