import { listarVendedores } from '@/features/venta/historial/api'
import { ESTADOS, type FiltrosVentas } from '@/features/venta/historial/tipos'
import { MEDIOS } from '@/features/venta/tipos'
import { Selector } from '@/shared/ui/campo'
import { RangoFechas } from '@/shared/ui/rango-fechas'
import { useConsulta } from '@/shared/useConsulta'

interface Props {
  filtros: FiltrosVentas
  onCambio: (cambios: Partial<FiltrosVentas>) => void
}

const opciones = (nombres: Record<string, string>) =>
  Object.entries(nombres).map(([valor, nombre]) => (
    <option key={valor} value={valor}>
      {nombre}
    </option>
  ))

export function Filtros({ filtros, onCambio }: Props) {
  // Si no llegan, la lista se ve igual: solo falta ese filtro.
  const { datos } = useConsulta(listarVendedores)
  const vendedores = Object.fromEntries((datos?.vendedores ?? []).map((v) => [String(v.id), v.nombre]))

  return (
    <form role="search" aria-label="Filtrar ventas" onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <RangoFechas desde={filtros.desde} hasta={filtros.hasta} onCambio={onCambio} />
      <Selector etiqueta="Medio de pago" value={filtros.medio} onChange={(e) => onCambio({ medio: e.target.value })}>
        <option value="">Todos</option>
        {opciones(MEDIOS)}
      </Selector>
      <Selector etiqueta="Vendedor" value={filtros.vendedor} onChange={(e) => onCambio({ vendedor: e.target.value })}>
        <option value="">Todos</option>
        {opciones(vendedores)}
      </Selector>
      <Selector etiqueta="Estado" value={filtros.estado} onChange={(e) => onCambio({ estado: e.target.value })}>
        <option value="">Todos</option>
        {opciones(ESTADOS)}
      </Selector>
    </form>
  )
}
