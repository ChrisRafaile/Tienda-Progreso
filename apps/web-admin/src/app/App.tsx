import { useState } from 'react'
import { aplicarTema, leerTema, type Tema } from '@/shared/tema'

const OPCIONES: { valor: Tema; etiqueta: string }[] = [
  { valor: 'sistema', etiqueta: 'Sistema' },
  { valor: 'light', etiqueta: 'Claro' },
  { valor: 'dark', etiqueta: 'Oscuro' },
]

/** Armazón inicial. Las pantallas llegan después de aprobar el esquema de datos. */
export function App() {
  const [tema, setTema] = useState<Tema>(leerTema)

  function elegir(nuevo: Tema) {
    aplicarTema(nuevo)
    setTema(nuevo)
  }

  return (
    <div className="min-h-dvh">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-surface px-4 py-3">
        <p className="text-lg font-semibold">Progreso</p>
        <fieldset className="flex rounded-md border border-input">
          <legend className="sr-only">Tema de color</legend>
          {OPCIONES.map(({ valor, etiqueta }) => (
            <label
              key={valor}
              className="flex min-h-11 cursor-pointer items-center px-3 text-sm has-checked:bg-accent has-checked:font-semibold has-focus-visible:outline-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name="tema"
                className="sr-only"
                checked={tema === valor}
                onChange={() => elegir(valor)}
              />
              {etiqueta}
            </label>
          ))}
        </fieldset>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="text-xl font-semibold">Administración y caja</h1>
        <p className="mt-2 text-muted-foreground">
          La base del sistema está instalada. Todavía no hay módulos disponibles.
        </p>
      </main>
    </div>
  )
}
