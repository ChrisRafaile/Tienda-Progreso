import type { Rol } from '@/features/acceso/tipos'

export const puedeVerMinimo = (rol: Rol) => rol === 'admin' || rol === 'almacenero'

export interface BajoMinimo {
  id: number
  sku: string
  nombre: string
  marca: string
  categoria: string | null
  unidad_medida: string
  ubicacion: string | null
  stock_actual: string
  stock_minimo: string
}

export interface PaginaMinimo {
  repuestos: BajoMinimo[]
  total: number
  agotados: number
  pagina: number
  por_pagina: number
}

export const porReponer = (total: number) => `${total} ${total === 1 ? 'repuesto' : 'repuestos'} por reponer`
export const cuantosAgotados = (agotados: number) => `${agotados} ${agotados === 1 ? 'agotado' : 'agotados'}`
