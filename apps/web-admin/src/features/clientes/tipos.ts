import type { Rol } from '@/features/acceso/tipos'

/** Catálogo 06 de SUNAT: los documentos que identifican a un cliente. */
export const DOCUMENTOS = [
  { valor: '1', nombre: 'DNI', largo: 8, numerico: true },
  { valor: '6', nombre: 'RUC', largo: 11, numerico: true },
  { valor: '4', nombre: 'Carné de extranjería', largo: 12, numerico: false },
  { valor: '7', nombre: 'Pasaporte', largo: 12, numerico: false },
] as const

export type TipoDocumento = (typeof DOCUMENTOS)[number]['valor']

export const documentoDe = (tipo: TipoDocumento) => DOCUMENTOS.find((d) => d.valor === tipo) ?? DOCUMENTOS[0]

export interface Cliente {
  id: number
  tipo_documento: TipoDocumento
  numero_documento: string
  nombre: string
  direccion: string | null
}

export type DatosCliente = Omit<Cliente, 'id'>

export interface PaginaClientes {
  clientes: Cliente[]
  total: number
  pagina: number
  por_pagina: number
}

export const puedeVerClientes = (rol: Rol) => rol !== 'almacenero'
export const puedeEditarClientes = (rol: Rol) => rol === 'admin' || rol === 'vendedor'
