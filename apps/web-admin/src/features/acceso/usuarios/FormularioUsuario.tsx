import { type FormEvent, useState } from 'react'
import { type DatosUsuario, type Rol, ROLES, type Usuario } from '@/features/acceso/tipos'
import { ErrorApi, mensajeDe } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Campo, Selector } from '@/shared/ui/campo'

/** Al crear va todo; al editar, solo lo que cambió. */
function leerFormulario(formulario: HTMLFormElement, usuario?: Usuario): DatosUsuario {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '')
  const nombre = texto('nombre').trim()
  const rol = texto('rol') as Rol
  const password = texto('password')

  if (!usuario) return { nombre, usuario: texto('usuario').trim(), rol, password }

  const activo = datos.has('activo')
  return {
    ...(nombre !== usuario.nombre && { nombre }),
    ...(rol !== usuario.rol && { rol }),
    ...(activo !== usuario.activo && { activo }),
    ...(password && { password }),
  }
}

interface Props {
  usuario?: Usuario | undefined
  onGuardar: (datos: DatosUsuario) => Promise<void>
  onCancelar: () => void
}

function useEnvio({ usuario, onGuardar, onCancelar }: Props) {
  const [error, setError] = useState<ErrorApi | Error>()
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = leerFormulario(evento.currentTarget, usuario)
    if (Object.keys(datos).length === 0) return onCancelar()
    setError(undefined)
    setEnviando(true)
    try {
      await onGuardar(datos)
    } catch (fallo) {
      setError(fallo as Error)
      setEnviando(false)
    }
  }

  const campos = error instanceof ErrorApi ? error.campos : {}
  const general = error && Object.keys(campos).length === 0 ? mensajeDe(error) : undefined
  return { enviar, enviando, campos, general }
}

export function FormularioUsuario(props: Props) {
  const { usuario, onCancelar } = props
  const { enviar, enviando, campos, general } = useEnvio(props)

  return (
    <form
      onSubmit={(e) => void enviar(e)}
      noValidate
      aria-labelledby="titulo-formulario"
      className="grid gap-4 rounded-lg border bg-surface p-5 md:grid-cols-2"
    >
      <h2 id="titulo-formulario" className="border-b pb-3 text-base font-semibold text-foreground md:col-span-2">
        {usuario ? `Editar a ${usuario.nombre}` : 'Nuevo usuario'}
      </h2>
      <Campo etiqueta="Nombre" name="nombre" defaultValue={usuario?.nombre} error={campos.nombre} autoComplete="off" autoFocus />
      {!usuario && <Campo etiqueta="Usuario" name="usuario" error={campos.usuario} autoComplete="off" autoCapitalize="none" spellCheck={false} />}
      <Selector etiqueta="Rol" name="rol" defaultValue={usuario?.rol ?? 'vendedor'} error={campos.rol}>
        {Object.entries(ROLES).map(([valor, etiqueta]) => (
          <option key={valor} value={valor}>
            {etiqueta}
          </option>
        ))}
      </Selector>
      <Campo etiqueta={usuario ? 'Nueva contraseña (opcional)' : 'Contraseña'} name="password" type="password" error={campos.password} autoComplete="new-password" />
      {usuario && (
        <div className="md:col-span-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
            <input type="checkbox" name="activo" defaultChecked={usuario.activo} className="size-4 accent-primary" />
            Puede ingresar al sistema
          </label>
          {campos.activo && <p className="text-sm text-destructive">{campos.activo}</p>}
        </div>
      )}
      {general && (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-destructive md:col-span-2">
          {general}
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4 md:col-span-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : usuario ? 'Guardar cambios' : 'Crear usuario'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
