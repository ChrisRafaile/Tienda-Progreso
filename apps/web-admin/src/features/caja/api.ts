import type { Caja, PaginaCajas, PaginaMovimientos } from '@/features/caja/tipos'
import { pedir } from '@/shared/api'

export const cajaActual = () => pedir<{ caja: Caja | null }>('/cajas/actual')

export const verCaja = (id: string | number) => pedir<{ caja: Caja }>(`/cajas/${id}`)

export const abrirCaja = (monto_inicial: string, clave: string) =>
  pedir<{ caja: Caja }>('/cajas', { metodo: 'POST', cuerpo: { monto_inicial }, clave })

export const movimientosDe = (cajaId: number, pagina: number) =>
  pedir<PaginaMovimientos>(`/cajas/${cajaId}/movimientos?page=${pagina}`)

export const registrarMovimiento = (cajaId: number, datos: { tipo: string; monto: string; motivo: string }, clave: string) =>
  pedir(`/cajas/${cajaId}/movimientos`, { metodo: 'POST', cuerpo: datos, clave })

export const cerrarCaja = (cajaId: number, datos: { monto_contado: string; observacion: string }, clave: string) =>
  pedir<{ caja: Caja }>(`/cajas/${cajaId}/cierre`, { metodo: 'POST', cuerpo: datos, clave })

export function listarCajas(desde: string, hasta: string, pagina: number) {
  const parametros = new URLSearchParams(Object.entries({ desde, hasta }).filter(([, valor]) => valor))
  parametros.set('page', String(pagina))

  return pedir<PaginaCajas>(`/cajas?${parametros}`)
}
