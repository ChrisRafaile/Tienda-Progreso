import type { DatosProveedor, PaginaProveedores, Proveedor } from '@/features/compras/tipos'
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
