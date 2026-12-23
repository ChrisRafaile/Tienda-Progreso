import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { anularCompra } from '@/features/compras/facturas/api'
import { type Compra, nombreDocumento } from '@/features/compras/facturas/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'
import { useEnvioUnico } from '@/shared/useEnvioUnico'

interface Props {
  compra: Compra
  onHecho: () => void
}

function Formulario({ compra, onHecho, onCancelar }: Props & { onCancelar: () => void }) {
  const avisar = useAvisar()
  const { formulario, enviar, enviando, errores, general } = useEnvioUnico(async (campos, clave) => {
    await anularCompra(compra.id, String(new FormData(campos).get('motivo') ?? '').trim(), clave)
    avisar('exito', `${nombreDocumento(compra)} anulada.`)
    onHecho()
  })

  return (
    <form
      ref={formulario}
      aria-label="Anular la compra"
      onSubmit={(e) => void enviar(e)}
      onKeyDown={enterAlSiguiente}
      noValidate
      className="flex max-w-xl flex-col gap-3 rounded-lg border bg-surface p-4"
    >
      <Campo
        name="motivo"
        etiqueta="Motivo de la anulación"
        maxLength={200}
        autoComplete="off"
        autoFocus
        ayuda="Sale del stock lo que entró y el documento se puede volver a cargar."
        error={errores.motivo}
      />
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

/** Solo para el admin; la API lo vuelve a comprobar. */
export function Anulacion(props: Props) {
  const [abierto, setAbierto] = useState(false)

  if (abierto) return <Formulario {...props} onCancelar={() => setAbierto(false)} />

  return (
    <Button variant="outline" className="self-start" onClick={() => setAbierto(true)}>
      <Undo2 aria-hidden className="size-4" />
      Anular compra
    </Button>
  )
}
