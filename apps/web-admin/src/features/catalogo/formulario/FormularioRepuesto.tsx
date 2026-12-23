import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { CamposCodigos, useCodigos } from '@/features/catalogo/formulario/CamposCodigos'
import { CamposRepuesto } from '@/features/catalogo/formulario/CamposRepuesto'
import { cambios, leerFormulario } from '@/features/catalogo/formulario/datos'
import type { DatosRepuesto, Opciones, Repuesto } from '@/features/catalogo/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { Button, buttonVariants } from '@/shared/ui/button'

interface Props {
  repuesto: Repuesto | undefined
  opciones: Opciones
  ponePrecio: boolean
  onGuardar: (datos: Partial<DatosRepuesto>) => Promise<void>
}

function useEnvio({ repuesto, onGuardar }: Props) {
  const [error, setError] = useState<Error>()
  const [enviando, setEnviando] = useState(false)
  const formulario = useRef<HTMLFormElement>(null)
  const codigos = useCodigos(repuesto?.codigos ?? [])

  // El primer campo rechazado recibe el foco: en móvil puede quedar fuera de la pantalla.
  useEffect(() => formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), [error])

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = leerFormulario(evento.currentTarget, codigos.filas)
    setError(undefined)
    setEnviando(true)
    try {
      await onGuardar(repuesto ? cambios(datos, repuesto) : datos)
    } catch (fallo) {
      setError(fallo as Error)
      setEnviando(false)
    }
  }

  const errores = error instanceof ErrorApi ? error.campos : {}
  const general = error && (Object.keys(errores).length > 0 ? 'Revisa los campos marcados.' : mensajeDe(error))

  return { formulario, enviar, enviando, codigos, errores, general }
}

export function FormularioRepuesto(props: Props) {
  const { repuesto, opciones, ponePrecio } = props
  const { formulario, enviar, enviando, codigos, errores, general } = useEnvio(props)

  return (
    <form
      ref={formulario}
      onSubmit={(e) => void enviar(e)}
      noValidate
      aria-labelledby="titulo-repuesto"
      className="grid gap-4 rounded-lg border bg-surface p-5 md:grid-cols-2"
    >
      <h1 id="titulo-repuesto" className="border-b pb-3 text-xl font-semibold tracking-tight text-foreground md:col-span-2">
        {repuesto ? 'Editar repuesto' : 'Nuevo repuesto'}
      </h1>
      <CamposRepuesto repuesto={repuesto} opciones={opciones} ponePrecio={ponePrecio} errores={errores} />
      <CamposCodigos {...codigos} errores={errores} />
      {repuesto && (
        <div className="md:col-span-2">
          {/* Sin marcar, una casilla no viaja: esto dice que estaba en el formulario. */}
          <input type="hidden" name="tiene_activo" value="1" />
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
            <input type="checkbox" name="activo" defaultChecked={repuesto.activo} className="size-4 accent-primary" />
            Activo en el catálogo
          </label>
        </div>
      )}
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-2">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4 md:col-span-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : repuesto ? 'Guardar cambios' : 'Crear repuesto'}
        </Button>
        <Link to={repuesto ? `/catalogo/${repuesto.id}` : '/catalogo'} className={buttonVariants({ variant: 'outline' })}>
          Cancelar
        </Link>
      </div>
    </form>
  )
}
