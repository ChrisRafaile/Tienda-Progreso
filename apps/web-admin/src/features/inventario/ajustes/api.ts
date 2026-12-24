import { pedir } from '@/shared/api'

export interface DatosAjuste {
  sentido: string
  cantidad: string
  motivo: string
}

export const registrarAjuste = (repuestoId: number, datos: DatosAjuste, clave: string) =>
  pedir<{ stock_actual: string }>(`/repuestos/${repuestoId}/ajustes`, { metodo: 'POST', cuerpo: datos, clave })
