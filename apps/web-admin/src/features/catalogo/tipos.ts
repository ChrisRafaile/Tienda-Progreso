import type { Rol } from '@/features/acceso/tipos'

export const TIPOS_CODIGO = { oem: 'OEM', parte: 'N.º de parte', barras: 'Barras', alterno: 'Alterno' } as const

/** Códigos de unidad de SUNAT (catálogo 03). */
export const UNIDADES = {
  NIU: 'Unidad',
  SET: 'Juego',
  KT: 'Kit',
  PR: 'Par',
  LTR: 'Litro',
  GLL: 'Galón',
  MTR: 'Metro',
} as const

export interface Codigo {
  tipo: keyof typeof TIPOS_CODIGO
  codigo: string
}

export interface DatosRepuesto {
  sku: string
  nombre: string
  marca: string
  categoria: string | null
  unidad_medida: keyof typeof UNIDADES
  ubicacion: string | null
  descripcion: string | null
  stock_minimo: string
  precio_venta?: string
  activo?: boolean
  codigos: Codigo[]
}

/** Los montos y cantidades llegan como texto decimal: la web no calcula con ellos. */
export interface Repuesto extends Required<DatosRepuesto> {
  id: number
  stock_actual: string
  /** La API no lo envía al vendedor. */
  costo_promedio?: string
}

export interface PaginaRepuestos {
  repuestos: Repuesto[]
  total: number
  pagina: number
  por_pagina: number
}

export interface Opciones {
  marcas: string[]
  categorias: string[]
}

export interface Vehiculo {
  id: number
  marca: string
  modelo: string
  /** Vacío: sirve para cualquiera. */
  motor: string
  anio_desde: number
  /** null: sigue vigente. */
  anio_hasta: number | null
}

/** Un vehículo de un repuesto. */
export interface Compatibilidad extends Omit<Vehiculo, 'id'> {
  vehiculo_id: number
  nota: string | null
}

/** Lo que se envía: la API valida los años. */
export interface DatosCompatibilidad {
  marca: string
  modelo: string
  motor: string | null
  anio_desde: string
  anio_hasta: string | null
  nota: string | null
}

/** Con los nombres que espera la API. Vacío: sin filtrar por eso. */
export interface FiltroAuto {
  auto_marca: string
  auto_modelo: string
  anio: string
  auto_motor: string
}

/** Solo para pintar la interfaz: el permiso real lo exige la API. */
/** Activo, con un mínimo puesto y el stock en él o debajo. Sin mínimo no se avisa. */
export const bajoMinimo = (r: Pick<Repuesto, 'activo' | 'stock_actual' | 'stock_minimo'>) =>
  r.activo && Number(r.stock_minimo) > 0 && Number(r.stock_actual) <= Number(r.stock_minimo)

export const puedeEditar = (rol: Rol) => rol === 'admin' || rol === 'almacenero'
export const fijaPrecio = (rol: Rol) => rol === 'admin'
