import type { Rol } from '@/features/acceso/tipos'

export interface DatosProveedor {
  ruc: string
  razon_social: string
  nombre_comercial: string | null
  direccion: string | null
  contacto: string | null
  telefono: string | null
  correo: string | null
  /** Al enviar va como se escribió: la API valida que sea un número. */
  dias_credito: number | string | null
  dias_entrega: number | string | null
  activo?: boolean
}

export interface Proveedor extends Required<DatosProveedor> {
  id: number
}

export interface PaginaProveedores {
  proveedores: Proveedor[]
  total: number
  pagina: number
  por_pagina: number
}

export interface Ingreso {
  id: number
  /** ISO en UTC. */
  fecha: string
  cantidad: string
  motivo: string
  usuario: string
  repuesto: { id: number; sku: string; nombre: string; unidad_medida: string }
}

export interface PaginaIngresos {
  ingresos: Ingreso[]
  total: number
  pagina: number
  por_pagina: number
}

/** El ingreso sin factura mueve stock: solo el admin. */
export const puedeIngresar = (rol: Rol) => rol === 'admin'

/** Solo para pintar la interfaz: el permiso real lo exige la API. */
export const puedeComprar = (rol: Rol) => rol === 'admin' || rol === 'almacenero'

export const nombreDe = (proveedor: Proveedor) => proveedor.nombre_comercial ?? proveedor.razon_social
