import type { DatosUsuario, Usuario } from '@/features/acceso/tipos'
import { pedir } from '@/shared/api'

export const iniciarSesion = (usuario: string, password: string) =>
  pedir<{ token: string; usuario: Usuario }>('/sesion', { metodo: 'POST', cuerpo: { usuario, password } })

export const sesionActual = () => pedir<{ usuario: Usuario }>('/sesion')

export const cerrarSesion = () => pedir<undefined>('/sesion', { metodo: 'DELETE' })

export const listarUsuarios = (pagina: number) =>
  pedir<{ usuarios: Usuario[]; total: number; pagina: number; por_pagina: number }>(`/usuarios?page=${pagina}`)

export const crearUsuario = (datos: DatosUsuario) =>
  pedir<{ usuario: Usuario }>('/usuarios', { metodo: 'POST', cuerpo: datos })

export const actualizarUsuario = (id: number, cambios: DatosUsuario) =>
  pedir<{ usuario: Usuario }>(`/usuarios/${id}`, { metodo: 'PATCH', cuerpo: cambios })
