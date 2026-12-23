import { Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { aplicarTema, leerTema, type Tema } from '@/shared/tema'

const OPCIONES = [
  { valor: 'sistema', etiqueta: 'Sistema', Icono: Monitor },
  { valor: 'light', etiqueta: 'Claro', Icono: Sun },
  { valor: 'dark', etiqueta: 'Oscuro', Icono: Moon },
] as const

export function SelectorTema() {
  const [tema, setTema] = useState<Tema>(leerTema)

  function elegir(nuevo: Tema) {
    aplicarTema(nuevo)
    setTema(nuevo)
  }

  return (
    <fieldset className="flex overflow-hidden rounded-md border border-input">
      <legend className="sr-only">Tema de color</legend>
      {OPCIONES.map(({ valor, etiqueta, Icono }) => (
        <label
          key={valor}
          title={etiqueta}
          className="grid size-11 cursor-pointer place-items-center has-checked:bg-accent has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring"
        >
          <input type="radio" name="tema" className="sr-only" checked={tema === valor} onChange={() => elegir(valor)} />
          <Icono aria-hidden className="size-5" />
          <span className="sr-only">{etiqueta}</span>
        </label>
      ))}
    </fieldset>
  )
}
