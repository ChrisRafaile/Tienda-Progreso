import type { FiltrosVentas, NotaCredito, PaginaVentas, Venta } from '@/features/venta/historial/tipos'
import { pedir } from '@/shared/api'

export function listarVentas(filtros: FiltrosVentas, pagina: number) {
  const parametros = new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor))
  parametros.set('page', String(pagina))

  return pedir<PaginaVentas>(`/ventas?${parametros}`)
}

/** Para el filtro: son las pocas cuentas del mostrador. */
export const listarVendedores = () => pedir<{ vendedores: { id: number; nombre: string }[] }>('/ventas/vendedores?per_page=100')

export const verVenta = (id: string) => pedir<{ venta: Venta }>(`/ventas/${id}`)

export const emitirNota = (
  venta: number,
  datos: { lineas: { venta_detalle_id: number; cantidad: string }[]; motivo: string; devolucion_medio?: string },
  clave: string,
) => pedir<{ nota: NotaCredito }>(`/ventas/${venta}/notas-credito`, { metodo: 'POST', cuerpo: datos, clave })

/** En lugar de una que SUNAT rechazó: mismo contenido, otro número. */
export const reemitirNota = (nota: number, clave: string) =>
  pedir<{ nota: NotaCredito }>(`/comprobantes/${nota}/reemision`, { metodo: 'POST', cuerpo: {}, clave })

export const anularVenta = (id: number, motivo: string, clave: string) =>
  pedir(`/ventas/${id}/anulacion`, { metodo: 'POST', cuerpo: { motivo }, clave })
