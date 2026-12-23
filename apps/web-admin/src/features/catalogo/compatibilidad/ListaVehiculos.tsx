import { X } from 'lucide-react'
import { rangoAnios } from '@/features/catalogo/formato'
import type { Compatibilidad } from '@/features/catalogo/tipos'
import { Button } from '@/shared/ui/button'

interface Props {
  vehiculos: Compatibilidad[]
  /** Solo quien puede editar el catálogo. */
  quitar: ((vehiculo: Compatibilidad) => void) | undefined
  ocupado: boolean
}

export function ListaVehiculos({ vehiculos, quitar, ocupado }: Props) {
  if (vehiculos.length === 0) return <p className="p-4 text-sm text-muted-foreground">Sin vehículos registrados.</p>

  return (
    <ul className="divide-y text-sm">
      {vehiculos.map((v) => {
        const auto = `${v.marca} ${v.modelo}`
        const anios = rangoAnios(v.anio_desde, v.anio_hasta)

        return (
          <li
            key={v.vehiculo_id}
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 transition-colors duration-150 hover:bg-elevated motion-reduce:transition-none"
          >
            <div className="min-w-48 flex-1">
              <p className="font-semibold text-foreground">{auto}</p>
              <p className="text-xs break-words text-muted-foreground">
                <span>{v.motor || 'Cualquier motor'}</span>
                {v.nota && <span> · {v.nota}</span>}
              </p>
            </div>
            <span className="dato whitespace-nowrap">{anios}</span>
            {quitar && (
              <Button variant="ghost" disabled={ocupado} aria-label={`Quitar ${[auto, v.motor, anios].filter(Boolean).join(' ')}`} onClick={() => quitar(v)}>
                <X aria-hidden className="size-4" />
                Quitar
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
