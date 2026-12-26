import type { Rol } from '@/features/acceso/tipos'
import type { Medio } from '@/features/venta/tipos'
import { hoyEnLima } from '@/shared/fecha'

/** Quien lleva la tienda y quien lleva las cuentas. La API lo exige. */
export const puedeVerReportes = (rol: Rol) => rol === 'admin' || rol === 'contador'

/** Lo vendido, lo devuelto en esos días y lo que queda. */
export interface Cifras {
  ventas: number
  total: string
  devoluciones: string
  neto: string
}

export interface PorMedio {
  medio: Medio
  cobrado: string
  devuelto: string
  neto: string
}

export interface Resumen {
  desde: string
  hasta: string
  hoy: Cifras
  periodo: Cifras
  por_medio: PorMedio[]
  por_vendedor: (Cifras & { vendedor_id: number; nombre: string })[]
}

export interface Dia extends Cifras {
  fecha: string
}

export interface PaginaDias {
  dias: Dia[]
  total: number
  pagina: number
  por_pagina: number
}

export interface Rango {
  desde: string
  hasta: string
}

/** La API no acepta más de un año; se avisa sin pedirlo. */
export function masDeUnAnio({ desde, hasta }: Rango) {
  if (!desde) return false
  const tope = `${Number(desde.slice(0, 4)) + 1}${desde.slice(4)}`

  return (hasta || hoyEnLima()) >= tope
}

export const cuantasVentas = (n: number) => `${n} ${n === 1 ? 'venta' : 'ventas'}`
