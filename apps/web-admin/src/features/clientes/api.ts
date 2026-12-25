import type { Cliente, DatosCliente, PaginaClientes } from '@/features/clientes/tipos'
import { pedir } from '@/shared/api'
import { escribirBase, type FiltrosBase } from '@/shared/useFiltrosUrl'

export function listarClientes(filtros: FiltrosBase) {
  const consulta = escribirBase(filtros).toString()

  return pedir<PaginaClientes>(consulta ? `/clientes?${consulta}` : '/clientes')
}

export const pedirCliente = (id: string) => pedir<{ cliente: Cliente }>(`/clientes/${id}`)

export const crearCliente = (datos: DatosCliente) => pedir<{ cliente: Cliente }>('/clientes', { metodo: 'POST', cuerpo: datos })

export const actualizarCliente = (id: number, datos: DatosCliente) =>
  pedir<{ cliente: Cliente }>(`/clientes/${id}`, { metodo: 'PUT', cuerpo: datos })
