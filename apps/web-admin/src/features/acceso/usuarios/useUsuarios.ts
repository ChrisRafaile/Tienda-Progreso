import { useCallback, useState } from 'react'
import { actualizarUsuario, crearUsuario, listarUsuarios } from '@/features/acceso/api'
import type { DatosUsuario, Usuario } from '@/features/acceso/tipos'
import { useConsulta } from '@/shared/useConsulta'

export function useUsuarios() {
  const [pagina, setPagina] = useState(1)
  const consultar = useCallback(() => listarUsuarios(pagina), [pagina])
  const { datos, error, recargar } = useConsulta(consultar)

  /** Crea o actualiza y vuelve a leer la página. Los errores los muestra el formulario. */
  async function guardar(cambios: DatosUsuario, id?: number): Promise<Usuario> {
    const { usuario } = id === undefined ? await crearUsuario(cambios) : await actualizarUsuario(id, cambios)
    recargar()
    return usuario
  }

  return { datos, error, recargar, guardar, irA: setPagina }
}
