export const ROLES = {
  admin: 'Administrador',
  almacenero: 'Almacenero',
  vendedor: 'Vendedor',
  contador: 'Contador',
} as const

export type Rol = keyof typeof ROLES

export interface Usuario {
  id: number
  nombre: string
  usuario: string
  rol: Rol
  activo: boolean
}

export interface DatosUsuario {
  nombre?: string
  usuario?: string
  rol?: Rol
  activo?: boolean
  password?: string
}
