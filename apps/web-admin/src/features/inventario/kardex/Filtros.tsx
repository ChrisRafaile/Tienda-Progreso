import { type FiltrosKardex, MOVIMIENTOS } from '@/features/inventario/kardex/tipos'
import { Campo, Selector } from '@/shared/ui/campo'
import { useTextoDiferido } from '@/shared/useTextoDiferido'

interface Props {
  filtros: FiltrosKardex
  /** La fecha final es anterior a la inicial. */
  alReves: boolean
  onCambio: (cambios: Partial<FiltrosKardex>) => void
}

/** Al teclear el año, el campo pasa por 0002, 0020…: esos no se piden. */
const usable = (fecha: string) => fecha === '' || fecha >= '2000'

export function Filtros({ filtros, alReves, onCambio }: Props) {
  const desde = useTextoDiferido(filtros.desde, (valor) => usable(valor) && onCambio({ desde: valor }))
  const hasta = useTextoDiferido(filtros.hasta, (valor) => usable(valor) && onCambio({ hasta: valor }))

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
      <Campo etiqueta="Desde" type="date" className="dato" value={desde.texto} onChange={(e) => desde.escribir(e.target.value)} />
      <Campo
        etiqueta="Hasta"
        type="date"
        className="dato"
        value={hasta.texto}
        onChange={(e) => hasta.escribir(e.target.value)}
        error={alReves ? 'Es anterior a la fecha inicial.' : undefined}
      />
    </form>
  )
}
