import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cliente } from '@/features/clientes/tipos'
import { imprimirHtml } from '@/features/venta/imprimirHtml'
import { escribir, pulsar, repuesto } from '@/test/repuestos'
import { BUJIA, cobros, FILTRO, leer, mostrador, vendida } from '@/test/venta'

// El navegador de las pruebas no imprime.
vi.mock('@/features/venta/imprimirHtml', () => ({ imprimirHtml: vi.fn() }))

const EMPRESA: Cliente = { id: 3, tipo_documento: '6', numero_documento: '20000002021', nombre: 'Transportes de Ejemplo S.A.C.', direccion: null }
const PERSONA: Cliente = { id: 4, tipo_documento: '1', numero_documento: '00000001', nombre: 'Persona de Ejemplo', direccion: null }
const MOTOR = repuesto({ id: 11, sku: 'PRG-MOT-003', nombre: 'Motor de arranque', precio_venta: '750.00', stock_actual: '2.000' })

const clientes = (todos = [EMPRESA, PERSONA]) => ({
  'GET /clientes': (_: unknown, consulta: URLSearchParams) => {
    const hallados = todos.filter((c) => `${c.numero_documento} ${c.nombre}`.includes(consulta.get('q') ?? ''))

    return [200, { clientes: hallados, total: hallados.length, pagina: 1, por_pagina: 25 }] as [number, unknown]
  },
})

const boleta = () =>
  [201, { venta: { id: 12, total: '12.35', comprobante: { tipo: '03', serie: 'B001', numero: 5 } }, vuelto: '0.00' }] as [number, unknown]

async function vendiendo(codigo = 'PRG-BUJ-001', extra: Parameters<typeof mostrador>[2] = {}) {
  const montado = mostrador('vendedor', [BUJIA, FILTRO, MOTOR], { 'POST /ventas': () => vendida(), ...clientes(), ...extra })
  await leer(codigo)
  await screen.findByLabelText(/Cantidad de/)

  return montado
}

async function cobrarConYape(monto = '12.35') {
  escribir('Yape (S/)', monto)
  await pulsar(/^Cobrar/)
}

/** Como el lector o el teclado: escribe y envía Enter. */
async function buscarCliente(texto: string) {
  await pulsar('Elegir cliente')
  const campo = screen.getByRole('searchbox', { name: 'Buscar cliente' })
  fireEvent.change(campo, { target: { value: texto } })
  fireEvent.submit(campo.closest('form') as HTMLFormElement)
}

describe('comprobante del mostrador', () => {
  beforeEach(() => void vi.mocked(imprimirHtml).mockClear())

  it('sale boleta sin cliente, y con el que se elija', async () => {
    const { llamadas } = await vendiendo()

    expect(screen.getByRole('button', { name: 'Boleta' })).toHaveAttribute('aria-pressed', 'true')
    await buscarCliente('Persona')
    await pulsar('Elegir Persona de Ejemplo')
    expect(screen.getByText('DNI 00000001')).toBeTruthy()
    // Con teclado, se sigue desde donde se estaba.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cambiar cliente' }))
    await cobrarConYape()

    await screen.findByText(/Venta n\.° 12/)
    expect(cobros(llamadas)[0]?.cuerpo).toMatchObject({ cliente_id: 4 })
    expect(cobros(llamadas)[0]?.cuerpo).not.toHaveProperty('comprobante')
  })

  it('la factura no se cobra sin un cliente con RUC', async () => {
    const { llamadas } = await vendiendo()

    await pulsar('Factura')
    await cobrarConYape()
    expect(screen.getByRole('alert').textContent).toContain('La factura necesita un cliente con RUC.')
    expect(cobros(llamadas)).toHaveLength(0)

    await buscarCliente('Ejemplo')
    expect(await screen.findByRole('button', { name: 'Elegir Persona de Ejemplo' })).toBeDisabled()
    await pulsar('Elegir Transportes de Ejemplo S.A.C.')
    await pulsar(/^Cobrar/)

    await screen.findByText(/Venta n\.° 12/)
    expect(cobros(llamadas)[0]?.cuerpo).toMatchObject({ comprobante: 'factura', cliente_id: 3 })
  })

  it('una boleta de más de S/ 700 pide los datos del comprador', async () => {
    const { llamadas } = await vendiendo('PRG-MOT-003')

    expect(screen.getByText('Las boletas de más de S/ 700 llevan los datos del comprador.')).toBeTruthy()
    await cobrarConYape('750')

    expect(screen.getByRole('alert').textContent).toContain('lleva los datos del comprador')
    expect(cobros(llamadas)).toHaveLength(0)
  })

  it('crea un cliente sin perder la venta, y el Enter del lector no lo guarda', async () => {
    const creado = { ...PERSONA, id: 9, numero_documento: '00000002', nombre: 'Cliente Nuevo' }
    const { llamadas } = await vendiendo('PRG-BUJ-001', { 'POST /clientes': () => [201, { cliente: creado }] })
    escribir('Yape (S/)', '12.35')

    await pulsar('Elegir cliente')
    await pulsar('Nuevo cliente')
    escribir('Número de documento', '00000002')
    escribir('Nombre o razón social', 'Cliente Nuevo')
    fireEvent.keyDown(screen.getByLabelText('Número de documento'), { key: 'Enter' })
    expect(document.activeElement).toBe(screen.getByLabelText('Nombre o razón social'))
    expect(llamadas.filter((l) => l.clave === 'POST /clientes')).toHaveLength(0)

    await pulsar('Registrar cliente')
    expect(await screen.findByText('DNI 00000002')).toBeTruthy()
    expect(screen.getByLabelText('Cantidad de Bujía de iridio')).toHaveValue('1')
    expect(screen.getByLabelText<HTMLInputElement>('Yape (S/)').value).toBe('12.35')
    expect(cobros(llamadas)).toHaveLength(0)
  })

  it('en factura, el cliente nuevo es con RUC', async () => {
    await vendiendo()

    await pulsar('Factura')
    await pulsar('Elegir cliente')
    await pulsar('Nuevo cliente')

    const tipo = screen.getByLabelText<HTMLSelectElement>('Tipo de documento')
    expect(tipo.value).toBe('6')
    expect(within(tipo).getAllByRole('option')).toHaveLength(1)
  })

  it('al cobrar imprime el ticket una vez y deja volver a imprimirlo', async () => {
    const html = '<p>Ticket B001-5</p>'
    const { llamadas } = await vendiendo('PRG-BUJ-001', { 'POST /ventas': boleta, 'GET /ventas/12/ticket': () => [200, { html }] })

    await cobrarConYape()

    expect(await screen.findByText('Boleta B001-5')).toBeTruthy()
    await vi.waitFor(() => expect(imprimirHtml).toHaveBeenCalledWith(html))
    expect(llamadas.filter((l) => l.clave === 'GET /ventas/12/ticket')).toHaveLength(1)
    await pulsar('Imprimir ticket')
    await vi.waitFor(() => expect(imprimirHtml).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('button', { name: 'Descargar PDF' })).toBeTruthy()
    // La siguiente venta empieza de cero.
    await leer('PRG-BUJ-001')
    expect(await screen.findByRole('button', { name: 'Elegir cliente' })).toBeTruthy()
  })

  it('si el ticket no llega, lo dice sin dar la venta por perdida', async () => {
    await vendiendo('PRG-BUJ-001', { 'POST /ventas': boleta })

    await cobrarConYape()

    expect(await screen.findByText(/No se pudo conectar con el servidor/)).toBeTruthy()
    expect(screen.getByText('Venta n.° 12 cobrada: S/ 12.35')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Imprimir ticket' })).toBeTruthy()
  })

  it('una venta sin comprobante no ofrece ticket', async () => {
    const { llamadas } = await vendiendo()

    await cobrarConYape()

    await screen.findByText(/Venta n\.° 12/)
    expect(screen.queryByRole('button', { name: 'Imprimir ticket' })).toBeNull()
    expect(llamadas.some((l) => l.clave === 'GET /ventas/12/ticket')).toBe(false)
  })
})
