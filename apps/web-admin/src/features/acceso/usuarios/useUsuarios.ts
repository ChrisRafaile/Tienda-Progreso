import { useCallback, useEffect, useState } from 'react'
import { actualizarUsuario, crearUsuario, listarUsuarios } from '@/features/acceso/api'
import type { DatosUsuario, Usuario } from '@/features/acceso/tipos'
import { mensajeDe } from '@/shared/api'

type Lista = { tipo: 'cargando' } | { tipo: 'error'; mensaje: string } | { tipo: 'lista'; usuarios: Usuario[] }

const porNombre = (a: Usuario, b: Usuario) => a.nombre.localeCompare(b.nombre, 'es')

export function useUsuarios() {
  const [lista, setLista] = useState<Lista>({ tipo: 'cargando' })

  const pedirLista = useCallback(
    () =>
      listarUsuarios().then(
        ({ usuarios }) => setLista({ tipo: 'lista', usuarios }),
        (error: unknown) => setLista({ tipo: 'error', mensaje: mensajeDe(error) }),
      ),
    [],
  )

  useEffect(() => void pedirLista(), [pedirLista])

  const recargar = () => {
    setLista({ tipo: 'cargando' })
    void pedirLista()
  }

  /** Crea o actualiza y deja la lista al día. Los errores los muestra el formulario. */
  async function guardar(datos: DatosUsuario, id?: number): Promise<Usuario> {
    const { usuario } = id === undefined ? await crearUsuario(datos) : await actualizarUsuario(id, datos)
    setLista((previa) =>
      previa.tipo === 'lista'
        ? { tipo: 'lista', usuarios: [...previa.usuarios.filter((u) => u.id !== usuario.id), usuario].sort(porNombre) }
        : previa,
    )
    return usuario
  }

  return { lista, recargar, guardar }
}
