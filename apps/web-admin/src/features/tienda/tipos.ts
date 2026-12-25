export interface DatosTienda {
  ruc: string
  razon_social: string
  nombre_comercial: string
  direccion_fiscal: string
  ubigeo: string
}

export type Ambiente = 'beta' | 'produccion'

export const AMBIENTES: Record<Ambiente, string> = { beta: 'Pruebas (beta)', produccion: 'Real (producción)' }

/** Las series que usa la tienda, con la que se propone si aún no hay ninguna. */
export const CASILLEROS = [
  { clave: 'factura', nombre: 'Factura', habitual: 'F001' },
  { clave: 'boleta', nombre: 'Boleta', habitual: 'B001' },
  { clave: 'nc_factura', nombre: 'Nota de crédito de factura', habitual: 'FC01' },
  { clave: 'nc_boleta', nombre: 'Nota de crédito de boleta', habitual: 'BC01' },
] as const

export type Casillero = (typeof CASILLEROS)[number]['clave']

export interface Serie {
  serie: string | null
  ultimo_numero: number
  /** Ya numeró comprobantes: no se puede cambiar. */
  usada: boolean
}

export type Series = Record<Casillero, Serie>

export type CambioSeries = { ambiente: Ambiente } & Partial<Record<Casillero, { serie: string; ultimo_numero: string }>>
