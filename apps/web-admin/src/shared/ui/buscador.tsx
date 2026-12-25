import { Search, X } from 'lucide-react'
import type { FormEvent } from 'react'
import { useTextoDiferido } from '@/shared/useTextoDiferido'
import { Input } from '@/shared/ui/input'

interface Props {
  inicial: string
  /** Mientras se escribe. */
  onCambio?: (texto: string) => void
  /** Enter, que es también lo que envía el lector de códigos tras leer. */
  onEnviar: (texto: string) => void
  /** Nombre del campo para lectores de pantalla. */
  etiqueta: string
  /** Lo que se puede escribir. */
  pista: string
  /** Nombre del formulario, cuando hay más de un buscador a la vista. */
  region?: string
  /** Sin indicarlo, se enfoca solo salvo en pantallas táctiles. */
  autoFocus?: boolean
}

export function Buscador(props: Props) {
  const { texto, escribir, detener } = useTextoDiferido(props.inicial, props.onCambio)
  const { etiqueta, pista, region } = props
  // En pantallas táctiles no se enfoca solo, para no abrir el teclado encima de los datos.
  const enfocar = props.autoFocus ?? !window.matchMedia?.('(pointer: coarse)').matches

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    detener()
    // Seleccionado, la siguiente lectura reemplaza el texto. Antes de avisar: seleccionar da el foco.
    evento.currentTarget.querySelector('input')?.select()
    props.onEnviar(texto)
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
        placeholder={pista}
        value={texto}
        onChange={(e) => escribir(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && escribir('', 0)}
        onFocus={(e) => e.target.select()}
        autoFocus={enfocar}
        autoComplete="off"
        spellCheck={false}
        data-parada
        className="pr-11 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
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
