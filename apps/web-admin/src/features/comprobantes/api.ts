import type { FiltrosComprobantes, PaginaComprobantes, Resumen } from '@/features/comprobantes/tipos'
import { pedir } from '@/shared/api'

export function listarComprobantes(filtros: FiltrosComprobantes & { q: string }, pagina: number) {
  const parametros = new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor))
  parametros.set('page', String(pagina))

  return pedir<PaginaComprobantes>(`/comprobantes?${parametros}`)
}

export const resumirComprobantes = () => pedir<Resumen>('/comprobantes/resumen')
