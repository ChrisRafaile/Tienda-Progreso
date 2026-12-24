import type { Rol } from '@/features/acceso/tipos'
import type { TipoDocumento } from '@/features/compras/facturas/tipos'

export const puedeVerKardex = (rol: Rol) => rol === 'admin' || rol === 'almacenero'

export const MOVIMIENTOS = {
  saldo_inicial: 'Conteo inicial',
  compra: 'Compra',
  venta: 'Venta',
  ajuste: 'Ajuste',
  devolucion: 'Devolución',
  anulacion_compra: 'Anulación de compra',
  anulacion_venta: 'Anulación de venta',
  ingreso_rapido: 'Ingreso rápido',
  regularizacion: 'Regularización',
  anulacion_ingreso: 'Ingreso anulado',
} as const

export interface Movimiento {
  id: number
  fecha: string
  tipo: keyof typeof MOVIMIENTOS
  /** Con signo: lo que entra es positivo. */
  cantidad: string
  stock_resultante: string
  motivo: string | null
  usuario: string
  documento: { compra_id: number; tipo_documento: TipoDocumento; serie: string; numero: string; proveedor: string } | null
}

export interface FiltrosKardex {
  tipo: string
  desde: string
  hasta: string
}

export interface PaginaKardex {
  movimientos: Movimiento[]
  total: number
  pagina: number
  por_pagina: number
}
