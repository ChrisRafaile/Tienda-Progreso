export const MEDIOS = { efectivo: 'Efectivo', yape: 'Yape', plin: 'Plin', tarjeta: 'Tarjeta', deposito: 'Depósito' } as const

export type Medio = keyof typeof MEDIOS

/** Lo escrito en cada medio. En efectivo, lo que entrega el cliente. */
export type Pagos = Record<Medio, string>

export const SIN_PAGOS: Pagos = { efectivo: '', yape: '', plin: '', tarjeta: '', deposito: '' }

/** Un repuesto en la venta. Sin costo: aquí no se muestra a nadie. */
export interface LineaVenta {
  id: number
  sku: string
  nombre: string
  precio: string
  stock: string
  cantidad: string
  rebaja: string
}

export type Clase = 'boleta' | 'factura'

export interface DatosVenta {
  lineas: { repuesto_id: number; cantidad: string; precio_unitario: string; descuento: string }[]
  pagos: { medio: Medio; monto: string }[]
  /** Sin indicarlo, boleta. */
  comprobante?: 'factura'
  cliente_id?: number
}

/** Catálogo 01 de SUNAT: 01 factura, 03 boleta. */
export const NOMBRES_COMPROBANTE = { '01': 'Factura', '03': 'Boleta' } as const

export type EstadoSunat = 'pendiente' | 'enviado' | 'aceptado' | 'observado' | 'rechazado' | 'baja'

export interface ComprobanteEmitido {
  tipo: '01' | '03'
  serie: string
  numero: number
}

export interface VentaCobrada {
  venta: { id: number; total: string; comprobante?: ComprobanteEmitido | null }
  vuelto: string
}
