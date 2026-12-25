import type { DatosVenta, VentaCobrada } from '@/features/venta/tipos'
import { pedir } from '@/shared/api'

export const cobrar = (datos: DatosVenta, clave: string) =>
  pedir<VentaCobrada>('/ventas', { metodo: 'POST', cuerpo: datos, clave })
