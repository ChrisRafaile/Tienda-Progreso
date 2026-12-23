import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cerrarSesion, iniciarSesion, sesionActual } from '@/features/acceso/api'
import type { Usuario } from '@/features/acceso/tipos'
import { alExpirar, borrarToken, guardarToken, leerToken, mensajeDe } from '@/shared/api'

export type Estado =
  | { tipo: 'cargando' }
  | { tipo: 'anonimo'; aviso?: string }
  | { tipo: 'sin-conexion'; mensaje: string }
  | { tipo: 'activa'; usuario: Usuario }

interface Sesion {
  estado: Estado
  ingresar: (usuario: string, password: string) => Promise<void>
  salir: () => Promise<void>
  cargar: () => Promise<void>
}

const Contexto = createContext<Sesion | null>(null)

export function useSesion(): Sesion {
  const sesion = useContext(Contexto)
  if (!sesion) throw new Error('useSesion necesita <ProveedorSesion>')
  return sesion
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(() => ({ tipo: leerToken() ? 'cargando' : 'anonimo' }))

  const cargar = useCallback(async () => {
    try {
      const { usuario } = await sesionActual()
      setEstado({ tipo: 'activa', usuario })
    } catch (error) {
      // Con el token aún guardado no fue un rechazo: el servidor no respondió.
      if (leerToken()) setEstado({ tipo: 'sin-conexion', mensaje: mensajeDe(error) })
    }
  }, [])

  useEffect(() => alExpirar(() => setEstado({ tipo: 'anonimo', aviso: 'Tu sesión terminó. Vuelve a ingresar.' })), [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia al llegar la respuesta
    if (leerToken()) void cargar()
  }, [cargar])

  const acciones = useMemo(
    () => ({
      cargar,
      ingresar: async (nombre: string, password: string) => {
        const { token, usuario } = await iniciarSesion(nombre, password)
        guardarToken(token)
        setEstado({ tipo: 'activa', usuario })
      },
      salir: async () => {
        // Sin conexión igual se sale aquí; el token caduca solo en el servidor.
        await cerrarSesion().catch(() => {})
        borrarToken()
        setEstado({ tipo: 'anonimo' })
      },
    }),
    [cargar],
  )

  return <Contexto value={{ estado, ...acciones }}>{children}</Contexto>
}
