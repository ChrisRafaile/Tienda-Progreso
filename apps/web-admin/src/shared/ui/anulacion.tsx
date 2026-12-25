import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  /** El botón que la abre: «Anular compra». */
  boton: string
  /** Nombre del formulario para lectores de pantalla. */
  etiqueta: string
  /** Qué va a pasar al confirmar. */
  ayuda: string
  anular: (motivo: string, clave: string) => Promise<void>
  onCancelar?: () => void
}

function Formulario({ etiqueta, ayuda, anular, onCancelar }: Omit<Props, 'boton'> & { onCancelar: () => void }) {
  const { formulario, enviar, enviando, errores, general } = useEnvioUnico(async (campos, clave) => {
    await anular(String(new FormData(campos).get('motivo') ?? '').trim(), clave)
  })

  return (
    <form
      ref={formulario}
      aria-label={etiqueta}
      onSubmit={(e) => void enviar(e)}
      onKeyDown={enterAlSiguiente}
      noValidate
      className="flex max-w-xl flex-col gap-3 rounded-lg border bg-surface p-4"
    >
      <Campo name="motivo" etiqueta="Motivo de la anulación" maxLength={200} autoComplete="off" autoFocus ayuda={ayuda} error={errores.motivo} />
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Anulando…' : 'Confirmar anulación'}
        </Button>
        <Button variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

/** Anular pide motivo y confirmación aparte. Quién puede lo decide la pantalla, y la API lo comprueba. */
export function Anulacion({ boton, onCancelar, ...props }: Props) {
  const [abierto, setAbierto] = useState(false)

  if (abierto) {
    return (
      <Formulario
        {...props}
        onCancelar={() => {
          setAbierto(false)
          onCancelar?.()
        }}
      />
    )
  }

  return (
    <Button variant="outline" className="self-start" onClick={() => setAbierto(true)}>
      <Undo2 aria-hidden className="size-4" />
      {boton}
    </Button>
  )
}
