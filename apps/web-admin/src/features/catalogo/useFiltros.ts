import { useMemo } from 'react'
import type { FiltroAuto } from '@/features/catalogo/tipos'
import { leerAuto, puestos } from '@/features/catalogo/vehiculo/filtroAuto'
import { escribirBase, type FiltrosBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

interface Cambios extends Partial<FiltrosBase> {
  /** Solo lo que cambia del vehículo. */
  auto?: Partial<FiltroAuto>
}

const leer = (parametros: URLSearchParams) => ({ ...leerBase(parametros), ...leerAuto(parametros) })

function escribir(filtros: ReturnType<typeof leer>) {
  const parametros = escribirBase(filtros)
  const { auto_marca, auto_modelo, anio, auto_motor } = filtros
  for (const [campo, valor] of Object.entries(puestos({ auto_marca, auto_modelo, anio, auto_motor }))) {
    parametros.set(campo, valor)
  }

  return parametros
}

export function useFiltros() {
  const { q, pagina, inactivos, auto_marca, auto_modelo, anio, auto_motor, filtrar } = useFiltrosUrl(leer, escribir)
  const auto = useMemo(() => ({ auto_marca, auto_modelo, anio, auto_motor }), [auto_marca, auto_modelo, anio, auto_motor])

  return { q, pagina, inactivos, auto, filtrar: ({ auto, ...resto }: Cambios) => filtrar({ ...resto, ...auto }) }
}
