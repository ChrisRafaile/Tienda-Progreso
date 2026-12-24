import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { abrir, persona, servidor } from '@/test/servidor'

const luis = persona('vendedor', { id: 2, nombre: 'Luis Ramos', usuario: 'lramos' })

function api(extra: Parameters<typeof servidor>[0] = {}) {
  return servidor({
    'GET /sesion': () => [200, { usuario: persona() }],
    'GET /usuarios': () => [200, { usuarios: [luis, persona()], total: 2, pagina: 1, por_pagina: 25 }],
    ...extra,
  })
}

const escribir = (etiqueta: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } })

describe('usuarios', () => {
  beforeEach(() => localStorage.setItem('progreso.token', '1|abc'))

  it('lista a las personas con su rol y estado', async () => {
    api()
    abrir('/usuarios')

    const fila = (await screen.findByText('lramos')).closest('tr')
    expect(fila).toHaveTextContent('Luis Ramos')
    expect(fila).toHaveTextContent('Vendedor')
    expect(fila).toHaveTextContent('Activo')
  })

  it('si la lista falla, lo dice y deja reintentar', async () => {
    api({ 'GET /usuarios': () => [500, {}] })
    abrir('/usuarios')
    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')

    api()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('lramos')).toBeInTheDocument()
  })

  it('crea un usuario y confirma con un aviso', async () => {
    const nuevo = persona('almacenero', { id: 3, nombre: 'Ana Soto', usuario: 'asoto' })
    const llamadas = api({ 'POST /usuarios': () => [201, { usuario: nuevo }] })
    abrir('/usuarios')
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))

    escribir('Nombre', 'Ana Soto')
    escribir('Usuario', 'asoto')
    escribir('Rol', 'almacenero')
    escribir('Contraseña', 'una-clave-larga')
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(await screen.findByText('Usuario «asoto» creado.')).toBeInTheDocument()
    expect(llamadas.find((l) => l.clave === 'POST /usuarios')?.cuerpo).toEqual({
      nombre: 'Ana Soto', usuario: 'asoto', rol: 'almacenero', password: 'una-clave-larga',
    })
  })

  it('muestra cada error junto a su campo y no cierra el formulario', async () => {
    api({ 'POST /usuarios': () => [422, { message: '…', errors: { usuario: ['Ese usuario ya existe.'] } }] })
    abrir('/usuarios')
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))
    escribir('Nombre', 'Luis')
    escribir('Usuario', 'lramos')
    escribir('Contraseña', 'una-clave-larga')

    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(await screen.findByText('Ese usuario ya existe.')).toBeInTheDocument()
    expect(screen.getByLabelText('Usuario')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Usuario')).toHaveAccessibleDescription('Ese usuario ya existe.')
  })

  it('al cerrar el formulario el foco vuelve a la pantalla', async () => {
    api()
    abrir('/usuarios')
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByRole('heading', { name: 'Usuarios' })).toHaveFocus()
  })

  it('al editar envía solo lo que cambió', async () => {
    const llamadas = api({ 'PATCH /usuarios/2': () => [200, { usuario: { ...luis, activo: false } }] })
    abrir('/usuarios')
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Luis Ramos' }))

    fireEvent.click(screen.getByLabelText('Puede ingresar al sistema'))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
    expect(llamadas.find((l) => l.clave === 'PATCH /usuarios/2')?.cuerpo).toEqual({ activo: false })
  })

  it('con muchas cuentas pide la página al servidor', async () => {
    const llamadas = api({
      'GET /usuarios': (_, consulta) => [200, { usuarios: [luis], total: 27, pagina: Number(consulta.get('page') ?? 1), por_pagina: 25 }],
    })
    abrir('/usuarios')

    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }))

    await waitFor(() => expect(llamadas.filter((l) => l.clave === 'GET /usuarios').at(-1)?.consulta.get('page')).toBe('2'))
  })
})
