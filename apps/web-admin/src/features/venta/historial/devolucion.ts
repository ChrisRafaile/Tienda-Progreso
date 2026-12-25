import { aDecimal, cantidad } from '@/features/catalogo/formato'
import { centimos, milesimas } from '@/features/venta/cuenta'
import type { LineaVendida } from '@/features/venta/historial/tipos'
import { ErrorApi } from '@/shared/api'

/** En milésimas, para no sumar decimales. */
export const porDevolver = (linea: LineaVendida) => (milesimas(linea.cantidad) ?? 0) - (milesimas(linea.devuelto) ?? 0)
export const unidadesEnTexto = (enMilesimas: number) => cantidad((enMilesimas / 1000).toFixed(3))

/** Como lo calcula la API: proporcional a lo pagado, y la última devolución se lleva el resto. */
function importe(linea: LineaVendida, unidades: number): number {
  const total = centimos(linea.total) ?? 0
  const resto = total - (centimos(linea.devuelto_total) ?? 0)
  if (unidades === porDevolver(linea)) return resto
  const vendidas = milesimas(linea.cantidad) ?? 1

  return Math.min(resto, Math.floor((2 * total * unidades + vendidas) / (2 * vendidas)))
}

/** Lo escrito por línea: qué se envía, cuánto suma y si es la venta entera. Manda la API. */
export function leerDevolucion(lineas: LineaVendida[], escritos: Record<number, string>) {
  const errores: Record<string, string> = {}
  const enviables: { venta_detalle_id: number; cantidad: string }[] = []
  let total = 0

  for (const linea of lineas) {
    const texto = (escritos[linea.id] ?? '').trim()
    const unidades = texto === '' ? 0 : milesimas(texto)
    if (unidades === null) errores[`linea-${linea.id}`] = 'Escribe una cantidad.'
    else if (unidades > porDevolver(linea)) errores[`linea-${linea.id}`] = `Como mucho ${unidadesEnTexto(porDevolver(linea))}.`
    else if (unidades > 0) {
      total += importe(linea, unidades)
      enviables.push({ venta_detalle_id: linea.id, cantidad: aDecimal(texto) })
    }
  }
  const entera = lineas.every((l) => milesimas((escritos[l.id] ?? '').trim()) === milesimas(l.cantidad))

  return { errores, enviables, total, entera }
}

/** La API numera las líneas por el orden enviado; aquí cada error va a su campo. */
export function enSusCampos(error: unknown, enviadas: { venta_detalle_id: number }[]) {
  if (!(error instanceof ErrorApi)) return error
  const campos = Object.entries(error.campos).map(([campo, mensaje]) => {
    const linea = /^lineas\.(\d+)\./.exec(campo)

    return [linea ? `linea-${enviadas[Number(linea[1])]?.venta_detalle_id}` : campo, mensaje]
  })

  return new ErrorApi(error.estado, error.message, Object.fromEntries(campos) as Record<string, string>)
}
