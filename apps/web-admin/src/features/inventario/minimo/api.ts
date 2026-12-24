import type { PaginaMinimo } from '@/features/inventario/minimo/tipos'
import { pedir } from '@/shared/api'

export function listarBajoMinimo({ q, categoria, anaquel }: Record<'q' | 'categoria' | 'anaquel', string>, pagina: number) {
  const parametros = new URLSearchParams(Object.entries({ q, categoria, anaquel }).filter(([, valor]) => valor))
  parametros.set('page', String(pagina))

  return pedir<PaginaMinimo>(`/stock-minimo?${parametros}`)
}

/** Para Inicio bastan los totales: una fila y no la lista. */
export const resumirMinimo = () => pedir<PaginaMinimo>('/stock-minimo?per_page=1')
