import type { Rol } from '@/features/acceso/tipos'

export const puedeCobrar = (rol: Rol) => rol === 'admin' || rol === 'vendedor'

/** Lo que no queda en el cajón: se coteja contra la app o el banco. */
export const MEDIOS = { yape: 'Yape', plin: 'Plin', tarjeta: 'Tarjeta', deposito: 'Depósito' } as const

export interface FilaCaja {
  id: number
  abierta_en: string
  abierta_por: string
  cerrada_en: string | null
  cerrada_por: string | null
  monto_inicial: string
  /** Lo del arqueo llega solo cuando ya está cerrada. */
  monto_esperado: string | null
  monto_contado: string | null
  diferencia: string | null
  observacion: string | null
}

export interface Caja extends FilaCaja {
  ingresos: string
  egresos: string
  ventas_efectivo: string | null
  otros_medios: Record<keyof typeof MEDIOS, string>
  /** Devuelto por nota de crédito sin ser efectivo. */
  devuelto_otros: Record<keyof typeof MEDIOS, string>
}

export interface MovimientoCaja {
  id: number
  fecha: string
  tipo: 'ingreso' | 'egreso'
  monto: string
  motivo: string
  usuario: string
}

interface Paginado {
  total: number
  pagina: number
  por_pagina: number
}

export type PaginaMovimientos = Paginado & { movimientos: MovimientoCaja[] }
export type PaginaCajas = Paginado & { cajas: FilaCaja[] }
