import { useCallback } from 'react'
import { listarOpciones } from '@/features/catalogo/api'
import { Selector } from '@/shared/ui/campo'
import { useConsulta } from '@/shared/useConsulta'

interface Props {
  marca: string
  categoria: string
  onCambio: (cambios: { marca?: string; categoria?: string }) => void
}

const opciones = (nombres: string[]) =>
  nombres.map((nombre) => (
    <option key={nombre} value={nombre}>
      {nombre}
    </option>
  ))

/** Las marcas y categorías del catálogo. Si no cargan, quedan «Todas». */
export function FiltrosProducto({ marca, categoria, onCambio }: Props) {
  const consultar = useCallback(() => listarOpciones(), [])
  const { datos } = useConsulta(consultar)

  return (
    <>
      <Selector etiqueta="Marca" value={marca} onChange={(e) => onCambio({ marca: e.target.value })}>
        <option value="">Todas</option>
        {opciones(datos?.marcas ?? [])}
      </Selector>
      <Selector etiqueta="Categoría" value={categoria} onChange={(e) => onCambio({ categoria: e.target.value })}>
        <option value="">Todas</option>
        {opciones(datos?.categorias ?? [])}
      </Selector>
    </>
  )
}
