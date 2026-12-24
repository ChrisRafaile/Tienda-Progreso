import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { FichaConteo } from '@/features/inventario/conteo/tipos'
import { sesion } from '@/test/compras'
import { escribir, pagina, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const BUJIA = repuesto()
const PENDIENTE = { id: 7, sku: 'PRG-BUJ-001', nombre: 'Bujía de iridio', ubicacion: 'A-03', unidad_medida: 'NIU' }

const avance = (pendientes = [PENDIENTE], contados = 1, total = contados + pendientes.length) => ({
  total,
  contados,
  pendientes,
  pagina: 1,
  por_pagina: 25,
})

const fichaConteo = (datos: Partial<FichaConteo> = {}): FichaConteo => ({
  repuesto: { ...PENDIENTE, activo: true },
  stock_actual: '4.000',
  sin_factura: '0.000',
  pide_costo: false,
  conteo: null,
  ...datos,
})

function conteo(rol: 'admin' | 'almacenero' = 'almacenero', extra: Parameters<typeof sesion>[1] = {}) {
  return sesion(rol, {
    'GET /conteo': () => [200, avance()],
    'GET /repuestos': (_, consulta) => [200, pagina(consulta.get('q') === 'nada' ? [] : [BUJIA])],
    'GET /repuestos/7/conteo': () => [200, fichaConteo()],
    'POST /repuestos/7/conteo': () => [201, fichaConteo()],
    ...extra,
  })
}

const buscador = () => screen.getByLabelText('Buscar repuesto para contar')
const escanear = (codigo: string) => {
  fireEvent.change(buscador(), { target: { value: codigo } })
  fireEvent.submit(buscador().closest('form') as HTMLFormElement)
}
const envios = (llamadas: ReturnType<typeof conteo>) => llamadas.filter((l) => l.clave === 'POST /repuestos/7/conteo')

describe('conteo inicial', () => {
  it('muestra el avance, lo que falta y el recordatorio de las facturas', async () => {
    conteo()
    abrir('/conteo')

    expect(await screen.findByText('1 de 2 contados')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Avance del conteo' })).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByRole('button', { name: 'Contar Bujía de iridio' })).toBeInTheDocument()
    expect(screen.getByText(/registra primero las facturas/i)).toBeInTheDocument()
  })

  it('lee, pide cuánto hay, guarda una sola vez y deja listo el lector', async () => {
    const llamadas = conteo()
    abrir('/conteo')

    await screen.findByText('1 de 2 contados')
    escanear('7501234567890')
    const cantidad = await screen.findByLabelText('Cantidad en anaquel')
    await waitFor(() => expect(cantidad).toHaveFocus())
    expect(screen.queryByLabelText(/Costo unitario/)).not.toBeInTheDocument()
    escribir('Cantidad en anaquel', '12,5')
    fireEvent.keyDown(cantidad, { key: 'Enter' })
    expect(screen.getByRole('button', { name: 'Guardar conteo' })).toHaveFocus()
    expect(envios(llamadas)).toHaveLength(0)

    await pulsar('Guardar conteo')

    expect(await screen.findByText('Contado: Bujía de iridio, 12.5.')).toBeInTheDocument()
    expect(envios(llamadas)).toHaveLength(1)
    expect(envios(llamadas)[0]?.cuerpo).toEqual({ cantidad: '12.5' })
    expect(envios(llamadas)[0]?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
    expect(screen.queryByLabelText('Cantidad en anaquel')).not.toBeInTheDocument()
    await waitFor(() => expect(buscador()).toHaveFocus())
    await waitFor(() => expect(llamadas.filter((l) => l.clave === 'GET /conteo')).toHaveLength(2))
  })

  it('avisa de lo ingresado sin factura y solo pide costo a quien corresponde', async () => {
    const llamadas = conteo('admin', {
      'GET /repuestos/7/conteo': () => [200, fichaConteo({ sin_factura: '5.000', pide_costo: true })],
    })
    abrir('/conteo')

    await pulsar('Contar Bujía de iridio')
    expect(await screen.findByText('Incluye en tu conteo las 5 que entraron sin factura.')).toBeInTheDocument()
    escribir('Cantidad en anaquel', '9')
    escribir('Costo unitario sin IGV (S/), opcional', '10,50')
    await pulsar('Guardar conteo')

    await waitFor(() => expect(envios(llamadas)[0]?.cuerpo).toEqual({ cantidad: '9', costo_unitario: '10.50' }))
  })

  it('lo ya contado no se vuelve a contar', async () => {
    conteo('almacenero', {
      'GET /repuestos/7/conteo': () => [
        200,
        fichaConteo({ conteo: { cantidad: '12.000', usuario: 'Alma', fecha: '2026-12-24T15:00:00+00:00' } }),
      ],
    })
    abrir('/conteo')

    await pulsar('Contar Bujía de iridio')

    expect(await screen.findByText(/Ya se contó: 12 · Alma/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Cantidad en anaquel')).not.toBeInTheDocument()
    await pulsar('Seguir contando')
    expect(screen.queryByText(/Ya se contó/)).not.toBeInTheDocument()
  })

  it('muestra junto a la cantidad lo que la API rechazó', async () => {
    conteo('almacenero', {
      'POST /repuestos/7/conteo': () => [422, { message: 'x', errors: { cantidad: ['La cantidad es demasiado grande.'] } }],
    })
    abrir('/conteo')

    await pulsar('Contar Bujía de iridio')
    await screen.findByLabelText('Cantidad en anaquel')
    escribir('Cantidad en anaquel', '7501234567890')
    await pulsar('Guardar conteo')

    expect(await screen.findByText('La cantidad es demasiado grande.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Cantidad en anaquel')).toHaveFocus())
  })

  it('un código desconocido lo dice y lleva a crear el repuesto', async () => {
    conteo()
    abrir('/conteo')

    await screen.findByText('1 de 2 contados')
    escanear('nada')

    expect(await screen.findByText('Nada coincide con «nada».')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crear repuesto' })).toHaveAttribute('href', '/catalogo/nuevo')
  })

  it.each([
    [avance([], 2), 'Todo el catálogo está contado.', 'Ver el catálogo'],
    [avance([], 0), 'Todavía no hay repuestos que contar.', 'Crear repuesto'],
  ])('sin pendientes lo dice y ofrece el siguiente paso', async (respuesta, mensaje, accion) => {
    conteo('almacenero', { 'GET /conteo': () => [200, respuesta] })
    abrir('/conteo')

    expect(await screen.findByText(mensaje)).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: accion })).toBeInTheDocument()
  })

  it('si falla el avance, permite reintentar', async () => {
    let intento = 0
    conteo('almacenero', { 'GET /conteo': () => (intento++ === 0 ? [500, { message: 'Se cayó.' }] : [200, avance()]) })
    abrir('/conteo')

    await pulsar('Reintentar')

    expect(await screen.findByText('1 de 2 contados')).toBeInTheDocument()
  })

  it('el vendedor no entra', async () => {
    sesion('vendedor', {})
    abrir('/conteo')

    expect(await screen.findByRole('heading', { name: /Hola/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Conteo inicial' })).not.toBeInTheDocument()
  })

  it('si una lectura anterior responde tarde, no reemplaza a la última', async () => {
    const OTRA = repuesto({ id: 8, sku: 'PRG-FLT-001', nombre: 'Filtro de aceite' })
    let responderPrimera = () => {}
    conteo('almacenero', {
      'GET /repuestos': (_, consulta) =>
        consulta.get('q') === 'lenta'
          ? new Promise((resolver) => (responderPrimera = () => resolver([200, pagina([BUJIA])])))
          : [200, pagina([OTRA])],
      'GET /repuestos/8/conteo': () => [200, fichaConteo({ repuesto: { ...PENDIENTE, id: 8, nombre: 'Filtro de aceite', activo: true } })],
    })
    abrir('/conteo')
    await screen.findByText('1 de 2 contados')

    escanear('lenta')
    escanear('rapida')
    await screen.findByLabelText('Cantidad en anaquel')
    await act(async () => responderPrimera())

    expect(screen.getByText('Filtro de aceite')).toBeInTheDocument()
  })
})
