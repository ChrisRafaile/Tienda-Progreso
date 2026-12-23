const MONTO = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Solo para mostrar: «1250.00» → «S/ 1,250.00». */
export const dinero = (valor: string) => `S/ ${MONTO.format(Number(valor))}`

/** «4.000» → «4», «2.500» → «2.5». */
export const cantidad = (valor: string) => (valor.includes('.') ? valor.replace(/0+$/, '').replace(/\.$/, '') : valor)

export const sinPrecio = (valor: string) => Number(valor) === 0

/** «45,50» → «45.50». Con punto, las comas son de millares. */
export const aDecimal = (texto: string) => (texto.includes('.') ? texto.replaceAll(',', '') : texto.replace(',', '.'))

export const hayStock = (stock: string) => Number(stock) > 0

export const rangoAnios = (desde: number, hasta: number | null) => {
  if (hasta === null) return `${desde} en adelante`
  return hasta === desde ? String(desde) : `${desde}–${hasta}`
}

/** Para listas de opciones: sin repetidos ni vacíos, en orden alfabético. */
export const unicos = (valores: string[]) => [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
