import { type ComprobanteEmitido, type EstadoSunat, type Medio, MEDIOS } from '@/features/venta/tipos'

export const ESTADOS = { completada: 'Completada', anulada: 'Anulada' } as const

export type Estado = keyof typeof ESTADOS

export interface FilaVendida {
  id: number
  fecha: string
  caja_id: number
  vendedor: string
  total: string
  estado: Estado
  medios: Medio[]
  con_nota: boolean
}

export interface LineaVendida {
  id: number
  repuesto_id: number
  sku: string
  descripcion: string
  cantidad: string
  precio_unitario: string
  descuento: string
  total: string
  /** Lo que ya devolvieron las notas de crédito. */
  devuelto: string
  devuelto_total: string
}

export interface NotaCredito {
  id: number
  serie: string
  numero: number
  total: string
  /** La nota rechazada en cuyo lugar se emitió esta, que es la que movió el stock y el dinero. */
  reemplaza_id: number | null
  /** Por qué la rechazó SUNAT. */
  rechazo: string | null
  /** Nulo si la nota anuló la venta, porque el cobro salió del arqueo, o si reemplaza a otra. */
  devolucion_medio: Medio | null
  estado_sunat: EstadoSunat
  fecha: string
  motivo: string
  /** Lo entregado: en efectivo, redondeado a favor del cliente. */
  devolver: string
}

export interface Venta extends Omit<FilaVendida, 'medios' | 'con_nota'> {
  /** Decide si devolver todo anula la venta. */
  caja_abierta: boolean
  op_gravada: string
  op_exonerada: string
  op_inafecta: string
  igv: string
  redondeo: string
  /** Suma de las rebajas de las líneas, redondeo incluido. */
  descuento: string
  anulada_en: string | null
  anulada_motivo: string | null
  comprobante: (ComprobanteEmitido & { estado_sunat: EstadoSunat }) | null
  notas: NotaCredito[]
  lineas: LineaVendida[]
  pagos: { medio: Medio; monto: string; referencia: string | null }[]
}

export interface PaginaVentas {
  ventas: FilaVendida[]
  total: number
  pagina: number
  por_pagina: number
}

export interface FiltrosVentas {
  desde: string
  hasta: string
  medio: string
  vendedor: string
  estado: string
}

export const nombresDe = (medios: Medio[]) => medios.map((medio) => MEDIOS[medio]).join(', ')
