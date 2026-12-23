import { UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSesion } from '@/features/acceso/sesion'
import type { DatosUsuario, Usuario } from '@/features/acceso/tipos'
import { FormularioUsuario } from '@/features/acceso/usuarios/FormularioUsuario'
import { TablaCargando, TablaUsuarios } from '@/features/acceso/usuarios/TablaUsuarios'
import { useUsuarios } from '@/features/acceso/usuarios/useUsuarios'
import { useAvisar } from '@/shared/ui/avisos'
import { Boton } from '@/shared/ui/boton'
import { EstadoError } from '@/shared/ui/estado-error'

export function PantallaUsuarios() {
  const { lista, recargar, guardar } = useUsuarios()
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={titulo} tabIndex={-1} className="text-xl font-semibold">
          Usuarios
        </h1>
        {!edicion && (
          <Boton variante="primario" onClick={() => setEdicion('nuevo')}>
            <UserPlus aria-hidden className="size-4" />
            Nuevo usuario
          </Boton>
        )}
      </div>
      {edicion && (
        <FormularioUsuario key={usuario?.id ?? 'nuevo'} usuario={usuario} onGuardar={alGuardar} onCancelar={cerrar} />
      )}
      {lista.tipo === 'cargando' && <TablaCargando />}
      {lista.tipo === 'error' && <EstadoError mensaje={lista.mensaje} reintentar={recargar} />}
      {lista.tipo === 'lista' &&
        (lista.usuarios.length > 0 ? (
          <TablaUsuarios usuarios={lista.usuarios} onEditar={setEdicion} />
        ) : (
          <p className="text-muted-foreground">Aún no hay usuarios. Crea el primero con «Nuevo usuario».</p>
        ))}
    </div>
  )
}
