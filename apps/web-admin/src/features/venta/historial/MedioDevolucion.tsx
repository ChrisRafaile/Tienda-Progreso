import { type Medio, MEDIOS } from '@/features/venta/tipos'
import { Selector } from '@/shared/ui/campo'

interface Props {
  /** Devolverlo todo con la caja abierta: no se elige nada, se anula. */
  anula: boolean
  medio: Medio | ''
  onElegir: (medio: Medio | '') => void
  error: string | undefined
}

/** Por dónde sale el dinero. */
export function MedioDevolucion({ anula, medio, onElegir, error }: Props) {
  if (anula) {
    return (
      <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
        Devolverlo todo con la caja abierta anula la venta: el cobro sale del arqueo. Devuelve el dinero por donde pagó.
      </p>
    )
  }

  return (
    <Selector
      etiqueta="Cómo se devuelve el dinero"
      value={medio}
      onChange={(e) => onElegir(e.target.value as Medio | '')}
      ayuda={medio === 'efectivo' ? 'Sale de la caja abierta como egreso.' : undefined}
      error={error}
    >
      <option value="">Elige…</option>
      {Object.entries(MEDIOS).map(([valor, nombre]) => (
        <option key={valor} value={valor}>
          {nombre}
        </option>
      ))}
    </Selector>
  )
}
