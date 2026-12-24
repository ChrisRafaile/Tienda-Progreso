import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import { App } from '@/app/App'
import { Proveedores } from '@/app/Proveedores'
import type { Rol, Usuario } from '@/features/acceso/tipos'

type Respuesta = [estado: number, datos?: unknown]
type Rutas = Record<string, (cuerpo: unknown, consulta: URLSearchParams) => Respuesta | Promise<Respuesta>>

export function persona(rol: Rol = 'admin', datos: Partial<Usuario> = {}): Usuario {
  return { id: 1, nombre: 'Rosa Quispe', usuario: 'rosa', rol, activo: true, ...datos }
}

/** API simulada: cada clave es «MÉTODO /ruta». Sin clave, es como si no hubiera red. */
export function servidor(rutas: Rutas) {
  const llamadas: { clave: string; cuerpo: unknown; consulta: URLSearchParams; autorizacion: string | null; clave_envio: string | null }[] = []

  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const { pathname, searchParams: consulta } = new URL(url)
    const clave = `${init.method} ${pathname.replace(/^\/api/, '')}`
    const cuerpo: unknown = init.body ? JSON.parse(init.body as string) : undefined
    const cabeceras = new Headers(init.headers)
    const autorizacion = cabeceras.get('Authorization')
    llamadas.push({ clave, cuerpo, consulta, autorizacion, clave_envio: cabeceras.get('Idempotency-Key') })
    const manejar = rutas[clave]
    if (!manejar) throw new TypeError('Failed to fetch')
    const [estado, datos] = await manejar(cuerpo, consulta)
    return new Response(estado === 204 ? null : JSON.stringify(datos), { status: estado })
  })

  return llamadas
}

export function abrir(ruta = '/') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Proveedores>
        <App />
      </Proveedores>
    </MemoryRouter>,
  )
}
