import { Link } from 'react-router'
import { CamposCodigos, useCodigos } from '@/features/catalogo/formulario/CamposCodigos'
import { CamposRepuesto } from '@/features/catalogo/formulario/CamposRepuesto'
import { cambios, leerFormulario } from '@/features/catalogo/formulario/datos'
import type { DatosRepuesto, Opciones, Repuesto } from '@/features/catalogo/tipos'
import { Button, buttonVariants } from '@/shared/ui/button'
import { useEnvio } from '@/shared/useEnvio'

interface Props {
  repuesto: Repuesto | undefined
  opciones: Opciones
  ponePrecio: boolean
  onGuardar: (datos: Partial<DatosRepuesto>) => Promise<void>
}

export function FormularioRepuesto(props: Props) {
  const { repuesto, opciones, ponePrecio } = props
  const { onGuardar } = props
  const codigos = useCodigos(repuesto?.codigos ?? [])
  const { formulario, enviar, enviando, errores, general } = useEnvio(async (campos) => {
    const datos = leerFormulario(campos, codigos.filas)
    await onGuardar(repuesto ? cambios(datos, repuesto) : datos)
  })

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
