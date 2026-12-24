import { UserPlus, Users } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSesion } from '@/features/acceso/sesion'
import type { DatosUsuario, Usuario } from '@/features/acceso/tipos'
import { FormularioUsuario } from '@/features/acceso/usuarios/FormularioUsuario'
import { TablaCargando, TablaUsuarios } from '@/features/acceso/usuarios/TablaUsuarios'
import { useUsuarios } from '@/features/acceso/usuarios/useUsuarios'
import { mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Paginacion } from '@/shared/ui/paginacion'

type PropsLista = Pick<ReturnType<typeof useUsuarios>, 'datos' | 'error' | 'recargar' | 'irA'> & { editar: (usuario: Usuario) => void }

function Lista({ datos, error, recargar, irA, editar }: PropsLista) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) return <TablaCargando />
  if (datos.total === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border bg-surface p-6">
        <Users aria-hidden className="size-6 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Aún no hay usuarios. Crea el primero con «Nuevo usuario».</p>
      </div>
    )
  }

  return (
    <>
      <TablaUsuarios usuarios={datos.usuarios} onEditar={editar} />
      <Paginacion {...datos} irA={irA} />
    </>
  )
}

export function PantallaUsuarios() {
  const { datos, error, recargar, guardar, irA } = useUsuarios()
  const { estado, cargar } = useSesion()
  const avisar = useAvisar()
  const [edicion, setEdicion] = useState<Usuario | 'nuevo'>()
  const usuario = edicion === 'nuevo' ? undefined : edicion
  const titulo = useRef<HTMLHeadingElement>(null)

  /** El control que tenía el foco desaparece: sin esto, el teclado vuelve al inicio de la página. */
  function cerrar() {
    setEdicion(undefined)
    titulo.current?.focus()
  }

  async function alGuardar(datos: DatosUsuario) {
    const guardado = await guardar(datos, usuario?.id)
    avisar('exito', usuario ? 'Cambios guardados.' : `Usuario «${guardado.usuario}» creado.`)
    cerrar()
    // Si se editó a sí mismo, la cabecera y los permisos deben reflejarlo.
    if (estado.tipo === 'activa' && estado.usuario.id === guardado.id) await cargar()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 ref={titulo} tabIndex={-1} className="text-xl font-semibold tracking-tight text-foreground">
            Usuarios
          </h1>
          <p className="text-sm text-muted-foreground">Cuentas del personal, roles y estado de acceso.</p>
        </div>
        {!edicion && (
          <Button onClick={() => setEdicion('nuevo')}>
            <UserPlus aria-hidden className="size-4" />
            Nuevo usuario
          </Button>
        )}
      </div>
      {edicion && (
        <FormularioUsuario key={usuario?.id ?? 'nuevo'} usuario={usuario} onGuardar={alGuardar} onCancelar={cerrar} />
      )}
      <Lista datos={datos} error={error} recargar={recargar} irA={irA} editar={setEdicion} />
    </div>
  )
}
