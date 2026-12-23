import type { FiltroAuto } from '@/features/catalogo/tipos'

export const SIN_AUTO: FiltroAuto = { auto_marca: '', auto_modelo: '', anio: '', auto_motor: '' }

export const esAnio = (texto: string) => /^\d{4}$/.test(texto) && Number(texto) >= 1950 && Number(texto) <= 2100

/** El vehículo que dice la dirección. Un año imposible se descarta: la API lo rechazaría. */
export function leerAuto(parametros: URLSearchParams): FiltroAuto {
  const leer = (campo: keyof FiltroAuto) => (parametros.get(campo) ?? '').trim().slice(0, 60)
  const anio = leer('anio')

  return { auto_marca: leer('auto_marca'), auto_modelo: leer('auto_modelo'), anio: esAnio(anio) ? anio : '', auto_motor: leer('auto_motor') }
}

/** Solo lo que se eligió, para la dirección y la API. */
export const puestos = (auto: FiltroAuto): Record<string, string> =>
  Object.fromEntries(Object.entries(auto).filter(([, valor]) => valor))

export const hayAuto = (auto: FiltroAuto) => Object.values(auto).some(Boolean)

/** «Toyota Yaris 2015 motor 1.3». */
export const describirAuto = ({ auto_marca, auto_modelo, anio, auto_motor }: FiltroAuto) =>
  [auto_marca, auto_modelo, anio, auto_motor && `motor ${auto_motor}`].filter(Boolean).join(' ')
