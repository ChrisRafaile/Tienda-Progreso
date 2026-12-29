import type { Rol } from '@/features/acceso/tipos'
import type { EstadoSunat } from '@/features/venta/tipos'

/** Ven y descargan lo emitido. La API lo exige. */
export const puedeVerComprobantes = (rol: Rol) => rol === 'admin' || rol === 'contador'

export const TIPOS = { '01': 'Factura', '03': 'Boleta', '07': 'Nota de crédito' } as const

export const ESTADOS: Record<EstadoSunat, string> = {
  pendiente: 'Por enviar',
  enviado: 'Enviado, sin constancia',
  aceptado: 'Aceptado',
  observado: 'Aceptado con observaciones',
  rechazado: 'Rechazado',
  baja: 'De baja',
}

export interface Comprobante {
  id: number
  tipo: keyof typeof TIPOS
  serie: string
  numero: number
  total: string
  estado_sunat: EstadoSunat
  venta_id: number
  fecha: string
  cliente: string
  documento: string | null
  /** Por qué lo observó o rechazó SUNAT, o por qué no salió el último intento. */
  codigo: string | null
  detalle: string | null
  /** En una nota de crédito, la boleta o factura que corrige. */
  modifica: string | null
  /** Una nota rechazada se vuelve a emitir con otro número: cuál reemplaza y cuál la reemplazó. */
  reemplaza: string | null
  reemplazada_por: string | null
  venta_anulada: boolean
  tiene_xml: boolean
  tiene_cdr: boolean
  /** El nombre que SUNAT exige para sus archivos. */
  archivo: string
}

export interface PaginaComprobantes {
  comprobantes: Comprobante[]
  total: number
  pagina: number
  por_pagina: number
}

export interface FiltrosComprobantes {
  desde: string
  hasta: string
  tipo: string
  estado: string
}

export interface Resumen {
  pendientes: number
  pendiente_desde: string | null
  rechazados: number
}
