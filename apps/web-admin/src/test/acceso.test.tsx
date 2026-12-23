import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { abrir, persona, servidor } from '@/test/servidor'

function ingresar(usuario = 'rosa', password = 'clave-de-prueba') {
  fireEvent.change(screen.getByLabelText('Usuario'), { target: { value: usuario } })
  fireEvent.change(screen.getByLabelText('Contraseña', { selector: 'input' }), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }))
}

describe('inicio de sesión', () => {
  it('ingresa, guarda el token y muestra la sesión', async () => {
    const llamadas = servidor({ 'POST /sesion': () => [201, { token: '1|abc', usuario: persona() }] })
    abrir()

    ingresar()

    expect(await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })).toBeInTheDocument()
    expect(localStorage.getItem('progreso.token')).toBe('1|abc')
    expect(llamadas[0]?.cuerpo).toEqual({ usuario: 'rosa', password: 'clave-de-prueba' })
  })

  it('explica una clave errada sin salir del formulario', async () => {
    const mensaje = 'Usuario o contraseña incorrectos.'
    servidor({ 'POST /sesion': () => [422, { message: mensaje, errors: { usuario: [mensaje] } }] })
    abrir()

    ingresar()

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeEnabled()
  })

  it('avisa cuando no hay conexión', async () => {
    servidor({})
    abrir()

    ingresar()

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar')
  })

  it('recupera la sesión guardada y envía el token', async () => {
    localStorage.setItem('progreso.token', '1|abc')
    const llamadas = servidor({ 'GET /sesion': () => [200, { usuario: persona('vendedor') }] })
    abrir()

    expect(await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })).toBeInTheDocument()
    expect(llamadas[0]?.autorizacion).toBe('Bearer 1|abc')
  })

  it('con un token vencido vuelve al ingreso y lo borra', async () => {
    localStorage.setItem('progreso.token', '1|viejo')
    servidor({ 'GET /sesion': () => [401, { message: 'Unauthenticated.' }] })
    abrir()

    expect(await screen.findByRole('status')).toHaveTextContent('Tu sesión terminó. Vuelve a ingresar.')
    expect(localStorage.getItem('progreso.token')).toBeNull()
  })

  it('si el servidor no responde conserva el token y deja reintentar', async () => {
    localStorage.setItem('progreso.token', '1|abc')
    servidor({})
    abrir()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar')
    expect(localStorage.getItem('progreso.token')).toBe('1|abc')

    servidor({ 'GET /sesion': () => [200, { usuario: persona() }] })
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })).toBeInTheDocument()
  })

  it('al salir revoca el token y vuelve al ingreso', async () => {
    localStorage.setItem('progreso.token', '1|abc')
    const llamadas = servidor({
      'GET /sesion': () => [200, { usuario: persona() }],
      'DELETE /sesion': () => [204],
    })
    abrir()

    fireEvent.click(await screen.findByRole('button', { name: 'Salir' }))

    expect(await screen.findByRole('button', { name: 'Ingresar' })).toBeInTheDocument()
    expect(llamadas.map((l) => l.clave)).toContain('DELETE /sesion')
    expect(localStorage.getItem('progreso.token')).toBeNull()
  })

  it('quien no es admin no ve Usuarios ni entra por la dirección', async () => {
    localStorage.setItem('progreso.token', '1|abc')
    const llamadas = servidor({ 'GET /sesion': () => [200, { usuario: persona('contador') }] })
    abrir('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })).toBeInTheDocument()
    const secciones = screen.getByRole('navigation', { name: 'Secciones' })
    expect(within(secciones).queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument()
    expect(llamadas.map((l) => l.clave)).not.toContain('GET /usuarios')
  })
})
