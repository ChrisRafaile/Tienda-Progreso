import type { DatosVenta, VentaCobrada } from '@/features/venta/tipos'
import { pedir, pedirArchivo } from '@/shared/api'

export const cobrar = (datos: DatosVenta, clave: string) =>
  pedir<VentaCobrada>('/ventas', { metodo: 'POST', cuerpo: datos, clave })

export const pedirTicket = (venta: number) => pedir<{ html: string }>(`/ventas/${venta}/ticket`)

export const pedirTicketPdf = (venta: number) => pedirArchivo(`/ventas/${venta}/ticket.pdf`)
