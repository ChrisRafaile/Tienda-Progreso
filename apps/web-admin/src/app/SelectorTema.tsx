import { Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/shared/cn'
import { aplicarTema, leerTema, type Tema } from '@/shared/tema'

const OPCIONES = [
  { valor: 'sistema', etiqueta: 'Sistema', Icono: Monitor },
  { valor: 'light', etiqueta: 'Claro', Icono: Sun },
  { valor: 'dark', etiqueta: 'Oscuro', Icono: Moon },
] as const

interface Props {
  compacto?: boolean
  /** Solo dentro del riel lateral: en tableta se apila en vertical. */
  enRiel?: boolean
}

export function SelectorTema({ compacto = false, enRiel = false }: Props) {
  const [tema, setTema] = useState<Tema>(leerTema)

  function elegir(nuevo: Tema) {
    aplicarTema(nuevo)
    setTema(nuevo)
  }

  return (
    <fieldset
      data-compacto={compacto ? 'true' : undefined}
      className={cn(
        'flex overflow-hidden rounded-md border border-input bg-canvas',
        enRiel && 'sm:max-lg:w-11 sm:max-lg:flex-col',
        compacto ? 'lg:w-11 lg:flex-col' : 'w-full flex-row',
      )}
    >
      <legend className="sr-only">Tema de color</legend>
      {OPCIONES.map(({ valor, etiqueta, Icono }) => (
        <label
          key={valor}
          title={etiqueta}
          className={cn(
            'grid min-h-11 cursor-pointer place-items-center text-muted-foreground transition-colors duration-150 hover:bg-elevated hover:text-foreground motion-reduce:transition-none has-checked:bg-accent has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring',
            enRiel && 'sm:max-lg:min-w-11 sm:max-lg:flex-none',
            compacto ? 'lg:min-w-11 lg:flex-none' : 'flex-1',
          )}
        >
          <input type="radio" name="tema" className="sr-only" checked={tema === valor} onChange={() => elegir(valor)} />
          <Icono aria-hidden className="size-4" />
          <span className="sr-only">{etiqueta}</span>
        </label>
      ))}
    </fieldset>
  )
}
