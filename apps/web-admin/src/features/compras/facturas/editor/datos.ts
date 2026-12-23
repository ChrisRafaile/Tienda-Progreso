import { aDecimal, cantidad } from '@/features/catalogo/formato'
import type { Compra, DatosCompra, Moneda, RepuestoDeLinea, TipoDocumento } from '@/features/compras/facturas/tipos'

/** Una línea mientras se escribe. */
export interface Linea {
  repuesto: RepuestoDeLinea
  cantidad: string
  precio: string
}

export const lineasDe = (compra: Compra | undefined): Linea[] =>
  compra?.lineas.map((l) => ({ repuesto: l.repuesto, cantidad: cantidad(l.cantidad), precio: cantidad(l.precio_unitario) })) ?? []

/** Lo que dicen los campos del documento, más lo que se eligió fuera de ellos. */
export function leerCompra(
  formulario: HTMLFormElement,
  elegido: { proveedor: number | null; tipo: TipoDocumento; moneda: Moneda; conIgv: boolean; lineas: Linea[] },
): DatosCompra {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim()
  const { proveedor, tipo, moneda, conIgv, lineas } = elegido

  return {
    proveedor_id: proveedor,
    tipo_documento: tipo,
    serie: texto('serie'),
    numero: texto('numero'),
    fecha_emision: texto('fecha_emision'),
    moneda,
    tipo_cambio: moneda === 'USD' ? aDecimal(texto('tipo_cambio')) || null : null,
    // Solo la factura se puede digitar sin IGV.
    precios_con_igv: tipo === '01' ? conIgv : true,
    total_documento: aDecimal(texto('total_documento')) || null,
    lineas: lineas.map((l) => ({
      repuesto_id: l.repuesto.id,
      cantidad: aDecimal(l.cantidad.trim()),
      precio_unitario: aDecimal(l.precio.trim()),
    })),
  }
}
