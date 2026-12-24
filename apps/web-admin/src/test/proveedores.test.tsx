import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Rol } from '@/features/acceso/tipos'
import type { Proveedor } from '@/features/compras/tipos'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

const ANDINA: Proveedor = {
  id: 4,
  ruc: '20000001016',
  razon_social: 'Distribuidora Andina S.A.C.',
  nombre_comercial: 'Andina Repuestos',
  direccion: null,
  contacto: 'Persona Ficticia',
  telefono: '+51 900 000 101',
  correo: null,
  dias_credito: 30,
  dias_entrega: 2,
  activo: true,
}

const pagina = (proveedores: Proveedor[]) => ({ proveedores, total: proveedores.length, pagina: 1, por_pagina: 25 })

function compras(rol: Rol, extra: Parameters<typeof servidor>[0] = {}) {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /proveedores': () => [200, pagina([ANDINA])],
    'GET /proveedores/4': () => [200, { proveedor: ANDINA }],
    ...extra,
  })
}

type Llamadas = ReturnType<typeof compras>
const ultima = (llamadas: Llamadas) => Object.fromEntries(llamadas.filter((l) => l.clave === 'GET /proveedores').at(-1)?.consulta ?? [])
const enviado = (llamadas: Llamadas, clave: string) => llamadas.find((l) => l.clave === clave)?.cuerpo

describe('lista de proveedores', () => {
  it('muestra nombre, RUC, contacto con teléfono para llamar y plazos', async () => {
    compras('almacenero')
    abrir('/proveedores')

    const fila = (await screen.findByRole('link', { name: 'Andina Repuestos' })).closest('tr') as HTMLElement
    expect(fila).toHaveTextContent('Distribuidora Andina S.A.C.')
    expect(fila).toHaveTextContent('20000001016')
    expect(fila).toHaveTextContent('Persona Ficticia')
    expect(within(fila).getByRole('link', { name: '+51 900 000 101' })).toHaveAttribute('href', 'tel:+51900000101')
    expect(fila).toHaveTextContent('30 días')
  })

  it('busca e incluye los de baja sin que un cambio pise al otro', async () => {
    const llamadas = compras('admin')
    abrir('/proveedores')
    await screen.findByRole('link', { name: 'Andina Repuestos' })

    escribir('Buscar proveedor', 'andina')
    fireEvent.click(screen.getByLabelText('Incluir dados de baja'))

    await waitFor(() => expect(ultima(llamadas)).toEqual({ q: 'andina', inactivos: '1' }))
  })

  it('enseña esqueleto, error con reintento y vacío con su acción', async () => {
    let caido = true
    compras('admin', { 'GET /proveedores': () => (caido ? [500, {}] : [200, pagina([])]) })
    abrir('/proveedores')

    expect(await screen.findByLabelText('Cargando proveedores')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')
    caido = false
    await pulsar('Reintentar')

    expect(await screen.findByText('Todavía no hay proveedores.')).toBeInTheDocument()
    expect(screen.getByText('Crea el primero con «Nuevo proveedor».')).toBeInTheDocument()
  })

  it('vendedor y contador no la ven', async () => {
    const llamadas = compras('vendedor')
    abrir('/proveedores')

    expect(await screen.findByRole('heading', { name: /Hola/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Proveedores' })).not.toBeInTheDocument()
    expect(llamadas.some((l) => l.clave.startsWith('GET /proveedores'))).toBe(false)
  })
})

describe('alta y edición', () => {
  it('crea con lo mínimo, avisa y vuelve a la lista', async () => {
    const llamadas = compras('almacenero', { 'POST /proveedores': () => [201, { proveedor: ANDINA }] })
    abrir('/proveedores')
    await pulsar('Nuevo proveedor', 'link')

    escribir('RUC', '20000001016')
    escribir('Razón social', ' Distribuidora Andina S.A.C. ')
    await pulsar('Crear proveedor')

    expect(await screen.findByText('Proveedor «Andina Repuestos» creado.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Proveedores' })).toBeInTheDocument()
    expect(enviado(llamadas, 'POST /proveedores')).toEqual({
      ruc: '20000001016',
      razon_social: 'Distribuidora Andina S.A.C.',
      nombre_comercial: null,
      direccion: null,
      contacto: null,
      telefono: null,
      correo: null,
      dias_credito: null,
      dias_entrega: null,
    })
  })

  it('señala el campo que rechaza la API sin borrar lo escrito', async () => {
    compras('admin', { 'POST /proveedores': () => [422, { errors: { ruc: ['Ese RUC no es válido: revisa los dígitos.'] } }] })
    abrir('/proveedores/nuevo')

    await screen.findByLabelText('RUC')
    escribir('RUC', '20000001017')
    escribir('Razón social', 'Otra S.A.')
    await pulsar('Crear proveedor')

    expect(await screen.findByText('Ese RUC no es válido: revisa los dígitos.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('RUC')).toHaveFocus())
    expect(screen.getByLabelText('Razón social')).toHaveValue('Otra S.A.')
  })

  it('al editar envía solo lo que cambió, incluida la baja', async () => {
    const llamadas = compras('almacenero', { 'PATCH /proveedores/4': () => [200, { proveedor: { ...ANDINA, activo: false } }] })
    abrir('/proveedores/4')

    expect(await screen.findByLabelText('Días de crédito')).toHaveValue('30')
    escribir('Teléfono', '900 000 999')
    fireEvent.click(screen.getByLabelText('Activo como proveedor'))
    await pulsar('Guardar cambios')

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
    expect(enviado(llamadas, 'PATCH /proveedores/4')).toEqual({ telefono: '900 000 999', activo: false })
  })

  it('dice si el proveedor no existe', async () => {
    compras('admin', { 'GET /proveedores/99': () => [404, { message: 'Not Found' }] })
    abrir('/proveedores/99')

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese proveedor no existe.')
  })
})
