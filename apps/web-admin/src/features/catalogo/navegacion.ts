import { useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { listarRepuestos } from '@/features/catalogo/api'
import { leerAuto, puestos } from '@/features/catalogo/vehiculo/filtroAuto'

/** Enter en el buscador: con un solo resultado abre su ficha; si no, muestra la lista. */
export function useAbrirBusqueda() {
  const navegar = useNavigate()
  const [parametros] = useSearchParams()
  const ultima = useRef(0)

  return async (texto: string) => {
    const q = texto.trim()
    const inactivos = parametros.has('inactivos')
    const auto = leerAuto(parametros)
    const turno = ++ultima.current
    // Si la consulta falla, la lista muestra el error y deja reintentar.
    const hallado = q ? await listarRepuestos({ q, inactivos, auto }).catch(() => undefined) : undefined
    if (turno !== ultima.current) return

    const unico = hallado?.total === 1 ? hallado.repuestos[0] : undefined
    if (unico) return void navegar(`/catalogo/${unico.id}`)

    const lista = new URLSearchParams({ ...(q && { q }), ...(inactivos && { inactivos: '1' }), ...puestos(auto) })
    void navegar({ pathname: '/catalogo', search: lista.toString() })
  }
}
