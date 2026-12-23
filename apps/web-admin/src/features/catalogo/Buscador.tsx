import { Search } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Input } from '@/shared/ui/input'

const ESPERA_MS = 250

interface Props {
  inicial: string
  /** Mientras se escribe. */
  onCambio?: (texto: string) => void
  /** Enter, que es también lo que envía el lector de códigos tras leer. */
  onEnviar: (texto: string) => void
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
  // En pantallas táctiles no se enfoca solo, para no abrir el teclado encima de los datos.
  const enfocar = !window.matchMedia?.('(pointer: coarse)').matches

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    detener()
    props.onEnviar(texto)
    // Seleccionado, la siguiente lectura reemplaza el texto.
    evento.currentTarget.querySelector('input')?.select()
  }

  return (
    <form role="search" onSubmit={enviar} className="relative">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Buscar repuesto"
        placeholder="Nombre, SKU o código"
        value={texto}
        onChange={(e) => escribir(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && escribir('', 0)}
        onFocus={(e) => e.target.select()}
        autoFocus={enfocar}
        autoComplete="off"
        spellCheck={false}
        data-parada
        className="pl-9"
      />
    </form>
  )
}
