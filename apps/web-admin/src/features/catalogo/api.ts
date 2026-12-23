import type { Compatibilidad, DatosCompatibilidad, DatosRepuesto, FiltroAuto, Opciones, PaginaRepuestos, Repuesto, Vehiculo } from '@/features/catalogo/tipos'
import { puestos, SIN_AUTO } from '@/features/catalogo/vehiculo/filtroAuto'
import { pedir } from '@/shared/api'

interface Filtros {
  q?: string
  pagina?: number
  inactivos?: boolean
  auto?: FiltroAuto
}

export function listarRepuestos({ q = '', pagina = 1, inactivos = false, auto = SIN_AUTO }: Filtros) {
  const parametros = new URLSearchParams(puestos(auto))
  if (q) parametros.set('q', q)
  if (pagina > 1) parametros.set('pagina', String(pagina))
  if (inactivos) parametros.set('inactivos', '1')
  const consulta = parametros.toString()

  return pedir<PaginaRepuestos>(consulta ? `/repuestos?${consulta}` : '/repuestos')
}

export const pedirRepuesto = (id: string) => pedir<{ repuesto: Repuesto }>(`/repuestos/${id}`)

export const listarOpciones = () => pedir<Opciones>('/catalogo/opciones')

export const crearRepuesto = (datos: Partial<DatosRepuesto>) =>
  pedir<{ repuesto: Repuesto }>('/repuestos', { metodo: 'POST', cuerpo: datos })

export const actualizarRepuesto = (id: number, cambios: Partial<DatosRepuesto>) =>
  pedir<{ repuesto: Repuesto }>(`/repuestos/${id}`, { metodo: 'PATCH', cuerpo: cambios })

export const listarEquivalentes = (id: number) => pedir<{ equivalentes: Repuesto[] }>(`/repuestos/${id}/equivalencias`)

export const enlazarEquivalente = (id: number, otro: number) =>
  pedir<undefined>(`/repuestos/${id}/equivalencias`, { metodo: 'POST', cuerpo: { repuesto_id: otro } })

export const quitarEquivalente = (id: number, otro: number) =>
  pedir<undefined>(`/repuestos/${id}/equivalencias/${otro}`, { metodo: 'DELETE' })

export const listarVehiculos = () => pedir<{ vehiculos: Vehiculo[] }>('/vehiculos')

export const listarCompatibilidades = (id: number) =>
  pedir<{ compatibilidades: Compatibilidad[] }>(`/repuestos/${id}/compatibilidades`)

export const agregarCompatibilidad = (id: number, datos: DatosCompatibilidad) =>
  pedir<undefined>(`/repuestos/${id}/compatibilidades`, { metodo: 'POST', cuerpo: datos })

export const quitarCompatibilidad = (id: number, vehiculo: number) =>
  pedir<undefined>(`/repuestos/${id}/compatibilidades/${vehiculo}`, { metodo: 'DELETE' })
