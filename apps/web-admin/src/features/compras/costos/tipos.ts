import type { TipoDocumento } from '@/features/compras/facturas/tipos'

/** Una compra registrada de un repuesto. Las cantidades y montos llegan como texto. */
export interface Costo {
  id: number
  compra_id: number
  /** Un día, sin hora. */
  fecha_emision: string
  proveedor: string
  tipo_documento: TipoDocumento
  serie: string
  numero: string
  cantidad: string
  /** Sin IGV si hubo factura; si no, lo pagado. */
  costo_soles: string
}

export interface PaginaCostos {
  costos: Costo[]
  total: number
  pagina: number
  por_pagina: number
}
