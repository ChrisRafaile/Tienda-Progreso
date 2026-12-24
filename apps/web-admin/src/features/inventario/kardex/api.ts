import type { FiltrosKardex, PaginaKardex } from '@/features/inventario/kardex/tipos'
import { pedir } from '@/shared/api'

export function pedirKardex(repuestoId: number, filtros: FiltrosKardex, pagina: number) {
  const parametros = new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor))
  parametros.set('page', String(pagina))

  return pedir<PaginaKardex>(`/repuestos/${repuestoId}/kardex?${parametros}`)
}
