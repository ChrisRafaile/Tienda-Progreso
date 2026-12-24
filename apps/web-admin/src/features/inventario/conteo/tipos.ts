import type { Rol } from '@/features/acceso/tipos'

export const puedeContar = (rol: Rol) => rol === 'admin' || rol === 'almacenero'

export interface PorContar {
  id: number
  sku: string
  nombre: string
  ubicacion: string | null
  unidad_medida: string
}

export interface Avance {
  total: number
  contados: number
  pendientes: PorContar[]
  pagina: number
  por_pagina: number
}

export interface FichaConteo {
  repuesto: PorContar & { activo: boolean }
  stock_actual: string
  /** Ingresado sin factura: ya está en el anaquel y se cuenta. */
  sin_factura: string
  pide_costo: boolean
  conteo: { cantidad: string; usuario: string; fecha: string } | null
}
