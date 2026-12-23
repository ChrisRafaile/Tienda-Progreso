import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Ingreso } from '@/features/compras/tipos'
import { catalogo, escribir, pulsar, repuesto } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

const INGRESO: Ingreso = {
  id: 12,
  // 04:30 en UTC todavía es la noche anterior en Lima.
  fecha: '2026-12-23T04:30:00.000000Z',
  cantidad: '5.000',
  motivo: 'Llegó hoy, falta la factura',
  usuario: 'Rosa Quispe',
  repuesto: { id: 7, sku: 'PRG-BUJ-001', nombre: 'Bujía de iridio', unidad_medida: 'NIU' },
}

const ENVIO = 'POST /repuestos/7/ingresos-rapidos'
type Llamadas = ReturnType<typeof servidor>
const envios = (llamadas: Llamadas) => llamadas.filter((l) => l.clave === ENVIO)

async function abrirFormulario(rutas: Parameters<typeof servidor>[0] = {}) {
  const llamadas = catalogo('admin', [repuesto()], rutas)
  abrir('/catalogo/7')
  await pulsar('Ingreso rápido')

  return llamadas
}

function llenar(unidades = '5', motivo = 'Llegó hoy, falta la factura') {
  escribir('Cantidad que llegó', unidades)
  escribir('Motivo', motivo)
}

describe('ingreso rápido en la ficha', () => {
  it.each(['almacenero', 'vendedor', 'contador'] as const)('no se ofrece al %s', async (rol) => {
    catalogo(rol)
    abrir('/catalogo/7')

    expect(await screen.findByRole('heading', { name: 'Bujía de iridio' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ingreso rápido' })).not.toBeInTheDocument()
  })

  it('no se ofrece en un repuesto dado de baja', async () => {
    catalogo('admin', [repuesto({ activo: false })])
    abrir('/catalogo/7')

    expect(await screen.findByRole('heading', { name: 'Bujía de iridio' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ingreso rápido' })).not.toBeInTheDocument()
  })

  it('muestra cómo queda el stock, envía con clave, avisa y actualiza la ficha', async () => {
    let stock = '4.000'
    const llamadas = await abrirFormulario({
      'GET /repuestos/7': () => [200, { repuesto: repuesto({ stock_actual: stock }) }],
      [ENVIO]: () => {
        stock = '9.500'
        return [201, { ingreso: INGRESO, stock_actual: stock }]
      },
    })

    expect(screen.getByLabelText('Cantidad que llegó')).toHaveFocus()
    llenar('5,5')
    expect(screen.getByText('Stock: 4 → 9.5')).toBeInTheDocument()
    await pulsar('Ingresar al stock')

    expect(await screen.findByText('Ingresó al stock. Queda por regularizar con la factura.')).toBeInTheDocument()
    expect(await screen.findByText('9.5')).toBeInTheDocument()
    expect(screen.queryByLabelText('Cantidad que llegó')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ingreso rápido' })).toHaveFocus()
    expect(envios(llamadas)[0]?.cuerpo).toEqual({ cantidad: '5.5', motivo: 'Llegó hoy, falta la factura' })
    expect(envios(llamadas)[0]?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
  })

  it('el Enter del lector no guarda: pasa al motivo y después al botón', async () => {
    const llamadas = await abrirFormulario()

    expect(fireEvent.keyDown(screen.getByLabelText('Cantidad que llegó'), { key: 'Enter' })).toBe(false)
    expect(screen.getByLabelText('Motivo')).toHaveFocus()
    expect(fireEvent.keyDown(screen.getByLabelText('Motivo'), { key: 'Enter' })).toBe(false)
    expect(screen.getByRole('button', { name: 'Ingresar al stock' })).toHaveFocus()
    expect(envios(llamadas)).toHaveLength(0)
  })

  it('tras un corte reintenta con la misma clave; el siguiente formulario usa otra', async () => {
    let caido = true
    const llamadas = await abrirFormulario({
      [ENVIO]: () => {
        if (caido) throw new TypeError('sin red')
        return [201, { ingreso: INGRESO, stock_actual: '9.000' }]
      },
    })

    llenar()
    await pulsar('Ingresar al stock')
    expect(await screen.findByRole('alert')).toHaveTextContent('Reintenta desde este formulario: no se duplicará.')
    caido = false
    await pulsar('Ingresar al stock')
    await pulsar('Ingreso rápido')
    llenar('1')
    await pulsar('Ingresar al stock')

    await waitFor(() => expect(envios(llamadas)).toHaveLength(3))
    const [primero, reintento, otro] = envios(llamadas).map((l) => l.clave_envio)
    expect(reintento).toBe(primero)
    expect(otro).not.toBe(primero)
  })

  it('señala el campo que rechaza la API y se puede cancelar', async () => {
    await abrirFormulario({ [ENVIO]: () => [422, { errors: { motivo: ['El campo motivo necesita al menos 5 caracteres.'] } }] })

    llenar('1', 'ya')
    await pulsar('Ingresar al stock')

    expect(await screen.findByText('El campo motivo necesita al menos 5 caracteres.')).toBeInTheDocument()
    expect(screen.getByLabelText('Motivo')).toHaveFocus()
    await pulsar('Cancelar')
    expect(screen.queryByLabelText('Motivo')).not.toBeInTheDocument()
  })
})

function regularizar(rol: 'admin' | 'almacenero' | 'vendedor', rutas: Parameters<typeof servidor>[0]) {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({ 'GET /sesion': () => [200, { usuario: persona(rol) }], ...rutas })
}

const pagina = (ingresos: Ingreso[]) => ({ ingresos, total: ingresos.length, pagina: 1, por_pagina: 25 })

describe('ingresos por regularizar', () => {
  it('muestra qué entró, por qué, quién, la hora de Lima y lleva a la ficha', async () => {
    regularizar('almacenero', { 'GET /ingresos-rapidos': () => [200, pagina([INGRESO])] })
    abrir('/ingresos')

    const enlace = await screen.findByRole('link', { name: 'Bujía de iridio' })
    expect(enlace).toHaveAttribute('href', '/catalogo/7')
    const fila = enlace.closest('tr') as HTMLElement
    for (const texto of ['PRG-BUJ-001', 'Llegó hoy, falta la factura', 'Rosa Quispe', '22/12/2026', '23:30']) {
      expect(fila).toHaveTextContent(texto)
    }
    expect(within(fila).getByText('5')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Por regularizar' })).toHaveAttribute('aria-current', 'page')
  })

  it('enseña esqueleto, error con reintento y vacío con salida al catálogo', async () => {
    let caido = true
    regularizar('admin', { 'GET /ingresos-rapidos': () => (caido ? [500, {}] : [200, pagina([])]) })
    abrir('/ingresos')

    expect(await screen.findByLabelText('Cargando ingresos')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')
    caido = false
    await pulsar('Reintentar')

    expect(await screen.findByText('No hay ingresos por regularizar.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir al catálogo' })).toHaveAttribute('href', '/catalogo')
  })

  it('el vendedor no la ve', async () => {
    const llamadas = regularizar('vendedor', {})
    abrir('/ingresos')

    expect(await screen.findByRole('heading', { name: /Hola/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Por regularizar' })).not.toBeInTheDocument()
    expect(llamadas.some((l) => l.clave === 'GET /ingresos-rapidos')).toBe(false)
  })
})
