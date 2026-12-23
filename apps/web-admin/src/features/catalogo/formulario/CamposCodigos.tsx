import { Plus, X } from 'lucide-react'
import { type KeyboardEvent, useRef, useState } from 'react'
import { type Codigo, TIPOS_CODIGO } from '@/features/catalogo/tipos'
import { Button } from '@/shared/ui/button'
import { Campo, Selector } from '@/shared/ui/campo'

export type FilaCodigo = Codigo & { clave: number; nueva?: boolean }

export function useCodigos(iniciales: Codigo[]) {
  const [filas, setFilas] = useState<FilaCodigo[]>(() => iniciales.map((c, clave) => ({ ...c, clave })))
  const siguiente = useRef(iniciales.length)

  return {
    filas,
    agregar: () => setFilas((f) => [...f, { tipo: 'oem', codigo: '', clave: siguiente.current++, nueva: true }]),
    cambiar: (clave: number, cambio: Partial<Codigo>) => setFilas((f) => f.map((c) => (c.clave === clave ? { ...c, ...cambio } : c))),
    quitar: (clave: number) => setFilas((f) => f.filter((c) => c.clave !== clave)),
  }
}

/** El lector manda Enter al terminar: no debe guardar el formulario a medias. */
const sinEnviar = (evento: KeyboardEvent) => evento.key === 'Enter' && evento.preventDefault()

type Props = ReturnType<typeof useCodigos> & { errores: Record<string, string> }

export function CamposCodigos({ filas, agregar, cambiar, quitar, errores }: Props) {
  return (
    <fieldset className="flex flex-col gap-3 md:col-span-2">
      <legend className="mb-2 text-sm font-semibold">Códigos (OEM, de parte, de barras)</legend>
      {filas.map((fila, i) => (
        <div key={fila.clave} className="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[11rem_1fr_auto]">
          <Selector etiqueta={`Tipo de código ${i + 1}`} value={fila.tipo} error={errores[`codigos.${i}.tipo`]} onChange={(e) => cambiar(fila.clave, { tipo: e.target.value as Codigo['tipo'] })}>
            {Object.entries(TIPOS_CODIGO).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </Selector>
          <div className="max-sm:row-start-2">
            <Campo etiqueta={`Código ${i + 1}`} value={fila.codigo} error={errores[`codigos.${i}.codigo`]} onChange={(e) => cambiar(fila.clave, { codigo: e.target.value })} onKeyDown={sinEnviar} autoFocus={fila.nueva} autoComplete="off" spellCheck={false} className="dato" />
          </div>
          <Button variant="ghost" aria-label={`Quitar código ${i + 1}`} onClick={() => quitar(fila.clave)}>
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      ))}
      <Button variant="outline" onClick={agregar} className="self-start">
        <Plus aria-hidden className="size-4" />
        Añadir código
      </Button>
    </fieldset>
  )
}
