import { fireEvent, screen } from '@testing-library/react'
import type { Rol } from '@/features/acceso/tipos'
import type { Repuesto } from '@/features/catalogo/tipos'
import { ABIERTA } from '@/test/caja'
import { pagina, repuesto } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

export const BUJIA = repuesto({ id: 7, sku: 'PRG-BUJ-001', nombre: 'Bujía de iridio', precio_venta: '12.35', stock_actual: '4.000' })
export const FILTRO = repuesto({ id: 9, sku: 'PRG-FIL-002', nombre: 'Filtro de aceite', precio_venta: '40.00', stock_actual: '10.000' })

type Rutas = Parameters<typeof servidor>[0]

/** Sesión con ese rol, la caja abierta y un catálogo que se puede cambiar durante la prueba. */
export function mostrador(rol: Rol = 'vendedor', catalogo: Repuesto[] = [BUJIA, FILTRO], extra: Rutas = {}) {
  localStorage.setItem('progreso.token', '1|abc')
  const hay = [...catalogo]
  const llamadas = servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /cajas/actual': () => [200, { caja: ABIERTA }],
    'GET /repuestos': (_, consulta) => [200, pagina(hay.filter((r) => `${r.sku} ${r.nombre}`.includes(consulta.get('q') ?? '')))],
    ...Object.fromEntries(
      catalogo.map((r, i) => [`GET /repuestos/${r.id}`, () => [200, { repuesto: hay[i] }] as [number, unknown]]),
    ),
    ...extra,
  })
  abrir('/vender')

  return { llamadas, hay }
}

export const buscador = () => screen.getByRole('searchbox', { name: 'Buscar repuesto para vender' })

/** Como el lector: escribe el código y envía Enter. */
export async function leer(codigo: string) {
  const campo = await screen.findByRole('searchbox', { name: 'Buscar repuesto para vender' })
  campo.focus()
  fireEvent.change(campo, { target: { value: codigo } })
  fireEvent.submit(campo.closest('form') as HTMLFormElement)
}

/** El `dd` que acompaña a ese nombre. */
export const cifra = (nombre: string) => screen.queryByText(nombre, { selector: 'dt' })?.nextElementSibling?.textContent ?? null

export const vendida = (vuelto = '0.00', total = '12.35') =>
  [201, { venta: { id: 12, total, redondeo: '0.00' }, vuelto }] as [number, unknown]

export const cobros = (llamadas: ReturnType<typeof servidor>) => llamadas.filter((l) => l.clave === 'POST /ventas')
