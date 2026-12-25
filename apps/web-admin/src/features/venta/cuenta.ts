import { aDecimal, cantidad, dinero } from '@/features/catalogo/formato'
import type { Cliente } from '@/features/clientes/tipos'
import { type Clase, type LineaVenta, type Medio, MEDIOS, type Pagos } from '@/features/venta/tipos'

/** Las cuentas se hacen con enteros. Manda la API: esto es para verlas antes de cobrar. */
function enEnteros(texto: string, decimales: number): number | null {
  const partes = new RegExp(`^(\\d{1,7})(?:\\.(\\d{0,${decimales}}))?$`).exec(aDecimal(texto.trim()))
  if (!partes) return null

  return Number(partes[1]) * 10 ** decimales + Number((partes[2] ?? '').padEnd(decimales, '0'))
}

export const centimos = (texto: string) => enEnteros(texto, 2)
export const milesimas = (texto: string) => enEnteros(texto, 3)
export const soles = (enCentimos: number) => (enCentimos / 100).toFixed(2)

/** El importe de una línea y lo que impide cobrarla. */
export function cuentaLinea(linea: LineaVenta, sinTope: boolean) {
  const unidades = milesimas(linea.cantidad) ?? 0
  const rebaja = linea.rebaja.trim() === '' ? 0 : centimos(linea.rebaja)
  const bruto = Math.floor(((centimos(linea.precio) ?? 0) * unidades + 500) / 1000)
  const sinStock = unidades > (milesimas(linea.stock) ?? 0)
  const tope = sinTope ? bruto : Math.floor(bruto / 10)

  let errorCantidad: string | undefined
  if (unidades === 0) errorCantidad = 'Escribe cuántas unidades.'
  else if (sinStock) errorCantidad = `En el sistema hay ${cantidad(linea.stock)}.`

  let errorRebaja: string | undefined
  if (rebaja === null) errorRebaja = 'Escribe un monto.'
  else if (rebaja > tope) {
    errorRebaja = sinTope ? 'La rebaja supera el importe.' : `Máximo ${dinero(soles(tope))} (10 %). Más, solo el administrador.`
  }

  return { total: Math.max(bruto - (rebaja ?? 0), 0), sinStock, errorCantidad, errorRebaja }
}

/** Cómo quedan los pagos contra el total. El efectivo se redondea a favor del cliente. */
export function repartir(total: number, escritos: Pagos) {
  const medios = Object.keys(MEDIOS) as Medio[]
  const usados = medios.filter((m) => escritos[m].trim() !== '' && centimos(escritos[m]) !== 0)
  const ilegible = usados.find((m) => centimos(escritos[m]) === null)
  const monto = (m: Medio) => (usados.includes(m) ? (centimos(escritos[m]) ?? 0) : 0)
  const efectivo = monto('efectivo')
  const porCobrar = total - medios.filter((m) => m !== 'efectivo').reduce((suma, m) => suma + monto(m), 0)
  const redondeo = efectivo > 0 && porCobrar > 0 ? porCobrar % 10 : 0
  const pendiente = porCobrar - redondeo - efectivo

  let problema: string | undefined
  if (ilegible) problema = `Revisa el monto de ${MEDIOS[ilegible]}.`
  else if (efectivo % 10 !== 0) problema = 'El efectivo va en múltiplos de S/ 0.10.'
  else if (porCobrar < 0) problema = 'Lo cobrado sin efectivo supera el total.'
  else if (efectivo > 0 && porCobrar === 0) problema = 'El total ya está cubierto: quita el efectivo.'
  else if (pendiente > 0) problema = `Falta ${dinero(soles(pendiente))} para completar el total.`

  return {
    problema,
    redondeo,
    aPagar: total - redondeo,
    falta: Math.max(pendiente, 0),
    vuelto: efectivo > 0 ? Math.max(-pendiente, 0) : 0,
    pagos: usados.map((medio) => ({ medio, monto: aDecimal(escritos[medio].trim()) })),
  }
}

/** Lo que aún no cubren los demás medios; en efectivo, ya redondeado. */
export function resto(total: number, escritos: Pagos, medio: Medio): string {
  const otros = (Object.keys(MEDIOS) as Medio[]).reduce((suma, m) => (m === medio ? suma : suma + (centimos(escritos[m]) ?? 0)), 0)
  const queda = Math.max(total - otros, 0)
  const monto = medio === 'efectivo' ? queda - (queda % 10) : queda

  return monto > 0 ? soles(monto) : ''
}

/** Sobre este importe, en céntimos, una boleta lleva los datos del comprador. */
export const BOLETA_SIN_DATOS = 70_000

/** Lo que falta saber de quien compra para poder emitir. Manda la API. */
export function problemaComprador(clase: Clase, cliente: Cliente | undefined, aPagar: number): string | undefined {
  if (clase === 'factura') return cliente?.tipo_documento === '6' ? undefined : 'La factura necesita un cliente con RUC.'
  if (!cliente && aPagar > BOLETA_SIN_DATOS) return 'Una boleta de más de S/ 700 lleva los datos del comprador.'

  return undefined
}
