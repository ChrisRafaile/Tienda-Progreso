import { Search, X } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Input } from '@/shared/ui/input'

const ESPERA_MS = 250

interface Props {
  inicial: string
  /** Mientras se escribe. */
  onCambio?: (texto: string) => void
  /** Enter, que es también lo que envía el lector de códigos tras leer. */
  onEnviar: (texto: string) => void
  etiqueta?: string
  /** Nombre del formulario, cuando hay más de un buscador a la vista. */
  region?: string
  /** Sin indicarlo, se enfoca solo salvo en pantallas táctiles. */
  autoFocus?: boolean
}

function useTexto({ inicial, onCambio }: Props) {
  const [texto, setTexto] = useState(inicial)
  const [previo, setPrevio] = useState(inicial)
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined)

  // La búsqueda cambió desde fuera (botón «Limpiar», atrás del navegador).
  if (inicial !== previo) {
    setPrevio(inicial)
    if (inicial !== texto.trim()) setTexto(inicial)
  }

  useEffect(() => () => clearTimeout(reloj.current), [])

  function escribir(valor: string, espera = ESPERA_MS) {
    setTexto(valor)
    clearTimeout(reloj.current)
    if (onCambio) reloj.current = setTimeout(() => onCambio(valor.trim()), espera)
  }

  return { texto, escribir, detener: () => clearTimeout(reloj.current) }
}

export function Buscador(props: Props) {
  const { texto, escribir, detener } = useTexto(props)
  const { etiqueta = 'Buscar repuesto', region } = props
  // En pantallas táctiles no se enfoca solo, para no abrir el teclado encima de los datos.
  const enfocar = props.autoFocus ?? !window.matchMedia?.('(pointer: coarse)').matches

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    detener()
    props.onEnviar(texto)
    // Seleccionado, la siguiente lectura reemplaza el texto.
    evento.currentTarget.querySelector('input')?.select()
  }

  return (
    <form role="search" aria-label={region} onSubmit={enviar} className="relative flex-1">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={etiqueta}
        placeholder="Nombre, SKU o código"
        value={texto}
        onChange={(e) => escribir(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && escribir('', 0)}
        onFocus={(e) => e.target.select()}
        autoFocus={enfocar}
        autoComplete="off"
        spellCheck={false}
        data-parada
        className="pr-11 pl-9"
      />
      {texto && (
        <button
          type="button"
          aria-label="Borrar texto"
          onClick={() => escribir('', 0)}
          className="absolute top-1/2 right-0 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:text-foreground motion-reduce:transition-none"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </form>
  )
}
