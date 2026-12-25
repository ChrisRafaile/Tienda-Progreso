import type { DatosVenta, VentaCobrada } from '@/features/venta/tipos'
import { pedir, pedirArchivo } from '@/shared/api'

export const cobrar = (datos: DatosVenta, clave: string) =>
  pedir<VentaCobrada>('/ventas', { metodo: 'POST', cuerpo: datos, clave })

export const pedirTicket = (ruta: string) => pedir<{ html: string }>(`${ruta}/ticket`)

export const pedirTicketPdf = (ruta: string) => pedirArchivo(`${ruta}/ticket.pdf`)
