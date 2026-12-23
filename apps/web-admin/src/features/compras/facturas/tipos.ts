import type { Ingreso } from '@/features/compras/tipos'

export const DOCUMENTOS = { '01': 'Factura', '03': 'Boleta', '00': 'Otro documento' } as const
export const ESTADOS = { borrador: 'Borrador', registrada: 'Registrada', anulada: 'Anulada' } as const

export type TipoDocumento = keyof typeof DOCUMENTOS
export type EstadoCompra = keyof typeof ESTADOS
export type Moneda = 'PEN' | 'USD'

/** Los montos llegan como texto decimal: las cuentas las hace la API. */
export interface ResumenCompra {
  id: number
  proveedor: { id: number; nombre: string }
  tipo_documento: TipoDocumento
  serie: string
  numero: string
  /** Un día, sin hora. */
  fecha_emision: string
  moneda: Moneda
  tipo_cambio: string
  precios_con_igv: boolean
  subtotal: string
  igv: string
  total: string
  estado: EstadoCompra
}

export interface RepuestoDeLinea {
  id: number
  sku: string
  nombre: string
  unidad_medida: string
}

export interface LineaCompra {
  id: number
  repuesto: RepuestoDeLinea
  cantidad: string
  precio_unitario: string
  costo_unitario: string
  /** Sin IGV y en soles. */
  costo_soles: string
  total: string
  precio_venta: string
  alerta: 'sin_precio' | 'margen_negativo' | null
}

export interface Compra extends ResumenCompra {
  lineas: LineaCompra[]
}

export interface FichaCompra {
  compra: Compra
  /** Lo que habrá que decidir antes de registrar un borrador. */
  ingresos_pendientes: Ingreso[]
}

export interface PaginaCompras {
  compras: ResumenCompra[]
  total: number
  pagina: number
  por_pagina: number
}

/** El documento como se envía: la API valida cada campo. */
export interface DatosCompra {
  proveedor_id: number | null
  tipo_documento: TipoDocumento
  serie: string
  numero: string
  fecha_emision: string
  moneda: Moneda
  tipo_cambio: string | null
  precios_con_igv: boolean
  total_documento: string | null
  lineas: { repuesto_id: number; cantidad: string; precio_unitario: string }[]
}

export const nombreDocumento = (c: Pick<ResumenCompra, 'tipo_documento' | 'serie' | 'numero'>) => `${DOCUMENTOS[c.tipo_documento]} ${c.serie}-${c.numero}`

const MONTO = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })

/** Solo para mostrar: «1250.0000» en dólares → «US$ 1,250.00». */
export const importe = (valor: string, moneda: Moneda = 'PEN') =>
  `${moneda === 'USD' ? 'US$' : 'S/'} ${MONTO.format(Number(valor))}`
