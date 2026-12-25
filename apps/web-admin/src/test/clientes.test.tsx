import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Rol } from '@/features/acceso/tipos'
import type { Cliente } from '@/features/clientes/tipos'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

// Documentos ficticios.
const ANA: Cliente = { id: 3, tipo_documento: '1', numero_documento: '00000001', nombre: 'Ana Ejemplo', direccion: null }

const pagina = (clientes: Cliente[]) => ({ clientes, total: clientes.length, pagina: 1, por_pagina: 25 })

function tienda(rol: Rol, extra: Parameters<typeof servidor>[0] = {}) {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /clientes': () => [200, pagina([ANA])],
    'GET /clientes/3': () => [200, { cliente: ANA }],
    ...extra,
  })
}

type Llamadas = ReturnType<typeof tienda>
const enviado = (llamadas: Llamadas, clave: string) => llamadas.find((l) => l.clave === clave)?.cuerpo

describe('lista de clientes', () => {
  it('muestra nombre y documento y busca en el servidor', async () => {
    const llamadas = tienda('vendedor')
    abrir('/clientes')

    const fila = (await screen.findByRole('link', { name: 'Ana Ejemplo' })).closest('tr') as HTMLElement
    expect(fila).toHaveTextContent('DNI')
    expect(fila).toHaveTextContent('00000001')

    escribir('Buscar cliente', 'ana')
    await waitFor(() => expect(llamadas.filter((l) => l.clave === 'GET /clientes').at(-1)?.consulta.get('q')).toBe('ana'))
  })

  it('el contador consulta, sin registrar ni editar', async () => {
    tienda('contador')
    abrir('/clientes')

    expect(await screen.findByText('Ana Ejemplo')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ana Ejemplo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Nuevo cliente' })).not.toBeInTheDocument()
  })

  it('sin clientes lo dice y el almacenero no la ve', async () => {
    tienda('admin', { 'GET /clientes': () => [200, pagina([])] })
    abrir('/clientes')
    expect(await screen.findByText('Todavía no hay clientes.')).toBeInTheDocument()
  })

  it('el almacenero no la ve', async () => {
    const llamadas = tienda('almacenero')
    abrir('/clientes')

    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('link', { name: 'Clientes' })).not.toBeInTheDocument()
    expect(llamadas.map((l) => l.clave)).not.toContain('GET /clientes')
  })
})

describe('formulario de cliente', () => {
  it('registra un cliente con RUC', async () => {
    const llamadas = tienda('vendedor', { 'POST /clientes': () => [201, { cliente: ANA }] })
    abrir('/clientes/nuevo')
    await screen.findByLabelText('Número de documento')

    escribir('Tipo de documento', '6')
    expect(screen.getByLabelText('Número de documento')).toHaveAttribute('maxlength', '11')
    escribir('Número de documento', '20000001016')
    escribir('Nombre o razón social', ' Transportes de Ejemplo ')
    await pulsar('Registrar cliente')

    await waitFor(() =>
      expect(enviado(llamadas, 'POST /clientes')).toEqual({
        tipo_documento: '6',
        numero_documento: '20000001016',
        nombre: 'Transportes de Ejemplo',
        direccion: null,
      }),
    )
  })

  it('marca el campo que la API rechaza', async () => {
    tienda('admin', {
      'POST /clientes': () => [422, { message: 'x', errors: { numero_documento: ['Ya hay un cliente con ese documento.'] } }],
    })
    abrir('/clientes/nuevo')
    await screen.findByLabelText('Número de documento')
    await pulsar('Registrar cliente')

    const campo = screen.getByLabelText('Número de documento')
    await waitFor(() => expect(campo).toHaveAttribute('aria-invalid', 'true'))
    expect(campo).toHaveAccessibleDescription('Ya hay un cliente con ese documento.')
  })

  it('al editar envía el cliente completo', async () => {
    const llamadas = tienda('admin', { 'PUT /clientes/3': () => [200, { cliente: ANA }] })
    abrir('/clientes/3')
    await screen.findByDisplayValue('Ana Ejemplo')

    escribir('Dirección (opcional)', 'Jr. de Ejemplo 5')
    await pulsar('Guardar cambios')

    await waitFor(() =>
      expect(enviado(llamadas, 'PUT /clientes/3')).toEqual({
        tipo_documento: '1',
        numero_documento: '00000001',
        nombre: 'Ana Ejemplo',
        direccion: 'Jr. de Ejemplo 5',
      }),
    )
    expect(await within(document.body).findByText('Cambios guardados.')).toBeInTheDocument()
  })
})
