import type { PaginaCostos } from '@/features/compras/costos/tipos'
import type { DatosProveedor, Ingreso, PaginaIngresos, PaginaProveedores, Proveedor } from '@/features/compras/tipos'
import { pedir } from '@/shared/api'
import { escribirBase, type FiltrosBase } from '@/shared/useFiltrosUrl'

export function listarProveedores(filtros: FiltrosBase) {
  const consulta = escribirBase(filtros).toString()

  return pedir<PaginaProveedores>(consulta ? `/proveedores?${consulta}` : '/proveedores')
}

export const pedirProveedor = (id: string) => pedir<{ proveedor: Proveedor }>(`/proveedores/${id}`)

export const crearProveedor = (datos: Partial<DatosProveedor>) =>
  pedir<{ proveedor: Proveedor }>('/proveedores', { metodo: 'POST', cuerpo: datos })

export const actualizarProveedor = (id: number, cambios: Partial<DatosProveedor>) =>
  pedir<{ proveedor: Proveedor }>(`/proveedores/${id}`, { metodo: 'PATCH', cuerpo: cambios })

export const listarIngresos = (pagina: number) => pedir<PaginaIngresos>(`/ingresos-rapidos?pagina=${pagina}`)

export const pedirCostos = (repuestoId: number, pagina: number) =>
  pedir<PaginaCostos>(`/repuestos/${repuestoId}/costos?pagina=${pagina}`)

export const registrarIngreso = (repuestoId: number, datos: { cantidad: string; motivo: string }, clave: string) =>
  pedir<{ ingreso: Ingreso; stock_actual: string }>(`/repuestos/${repuestoId}/ingresos-rapidos`, { metodo: 'POST', cuerpo: datos, clave })

export const anularIngreso = (id: number, motivo: string, clave: string) =>
  pedir<{ stock_actual: string }>(`/ingresos-rapidos/${id}/anulacion`, { metodo: 'POST', cuerpo: { motivo }, clave })
