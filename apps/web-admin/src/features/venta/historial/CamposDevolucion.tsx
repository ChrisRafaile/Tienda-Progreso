import { porDevolver, unidadesEnTexto } from '@/features/venta/historial/devolucion'
import type { LineaVendida } from '@/features/venta/historial/tipos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'

interface Props {
  lineas: LineaVendida[]
  escritos: Record<number, string>
  onEscribir: (escritos: Record<number, string>) => void
  errores: Record<string, string>
}

/** Cuánto se devuelve de cada línea a la que le queda algo. */
export function CamposDevolucion({ lineas, escritos, onEscribir, errores }: Props) {
  const quedan = lineas.filter((l) => porDevolver(l) > 0)
  const todo = () => onEscribir(Object.fromEntries(quedan.map((l) => [l.id, unidadesEnTexto(porDevolver(l))])))

  return (
    <>
      {quedan.map((l, i) => (
        <Campo
          key={l.id}
          etiqueta={l.descripcion}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={i === 0}
          value={escritos[l.id] ?? ''}
          onChange={(e) => onEscribir({ ...escritos, [l.id]: e.target.value })}
          ayuda={`Por devolver: ${unidadesEnTexto(porDevolver(l))}.`}
          error={errores[`linea-${l.id}`]}
        />
      ))}
      <Button variant="outline" className="self-start" onClick={todo}>
        Devolver todo
      </Button>
    </>
  )
}
