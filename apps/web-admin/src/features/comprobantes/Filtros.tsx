import { ESTADOS, type FiltrosComprobantes, TIPOS } from '@/features/comprobantes/tipos'
import { Selector } from '@/shared/ui/campo'
import { RangoFechas } from '@/shared/ui/rango-fechas'

interface Props {
  filtros: FiltrosComprobantes
  onCambio: (cambios: Partial<FiltrosComprobantes>) => void
}

const opciones = (nombres: Record<string, string>) =>
  Object.entries(nombres).map(([valor, nombre]) => (
    <option key={valor} value={valor}>
      {nombre}
    </option>
  ))

export function Filtros({ filtros, onCambio }: Props) {
  // «De baja» no se ofrece: en mostrador se corrige con nota de crédito.
  const estados = Object.fromEntries(Object.entries(ESTADOS).filter(([estado]) => estado !== 'baja'))

  return (
    <form role="search" aria-label="Filtrar comprobantes" onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <RangoFechas desde={filtros.desde} hasta={filtros.hasta} onCambio={onCambio} />
      <Selector etiqueta="Tipo" value={filtros.tipo} onChange={(e) => onCambio({ tipo: e.target.value })}>
        <option value="">Todos</option>
        {opciones(TIPOS)}
      </Selector>
      <Selector etiqueta="Estado ante SUNAT" value={filtros.estado} onChange={(e) => onCambio({ estado: e.target.value })}>
        <option value="">Todos</option>
        {opciones(estados)}
      </Selector>
    </form>
  )
}
