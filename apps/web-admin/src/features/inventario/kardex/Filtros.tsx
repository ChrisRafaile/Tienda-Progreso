import { type FiltrosKardex, MOVIMIENTOS } from '@/features/inventario/kardex/tipos'
import { Selector } from '@/shared/ui/campo'
import { RangoFechas } from '@/shared/ui/rango-fechas'

interface Props {
  filtros: FiltrosKardex
  onCambio: (cambios: Partial<FiltrosKardex>) => void
}

export function Filtros({ filtros, onCambio }: Props) {
  return (
    <form role="search" aria-label="Filtrar movimientos" onSubmit={(e) => e.preventDefault()} className="grid gap-3 md:grid-cols-3">
      <Selector etiqueta="Tipo de movimiento" value={filtros.tipo} onChange={(e) => onCambio({ tipo: e.target.value })}>
        <option value="">Todos</option>
        {Object.entries(MOVIMIENTOS).map(([valor, nombre]) => (
          <option key={valor} value={valor}>
            {nombre}
          </option>
        ))}
      </Selector>
      <RangoFechas desde={filtros.desde} hasta={filtros.hasta} onCambio={onCambio} />
    </form>
  )
}
