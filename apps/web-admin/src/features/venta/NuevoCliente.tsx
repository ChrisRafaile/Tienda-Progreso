import { crearCliente } from '@/features/clientes/api'
import { CamposCliente, leerCliente } from '@/features/clientes/FormularioCliente'
import type { Cliente } from '@/features/clientes/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { Button } from '@/shared/ui/button'
import { useEnvio } from '@/shared/useEnvio'

interface Props {
  soloRuc: boolean
  onCreado: (cliente: Cliente) => void
  onCancelar: () => void
}

/** El alta rápida del mostrador. Si el documento ya está registrado, la API lo dice en su campo. */
export function NuevoCliente({ soloRuc, onCreado, onCancelar }: Props) {
  const { formulario, enviar, enviando, errores, general } = useEnvio(async (campos) => {
    onCreado((await crearCliente(leerCliente(campos))).cliente)
  })

  return (
    <form
      ref={formulario}
      onSubmit={(e) => void enviar(e)}
      onKeyDown={enterAlSiguiente}
      noValidate
      aria-label="Nuevo cliente"
      className="flex flex-col gap-3"
    >
      <CamposCliente cliente={undefined} errores={errores} soloRuc={soloRuc} />
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Registrar cliente'}
        </Button>
        <Button variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
