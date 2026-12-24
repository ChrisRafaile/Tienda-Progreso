import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ficha, sesion } from '@/test/compras'
import { escribir, pagina, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const ANDINA = { id: 4, ruc: '20000001016', razon_social: 'Distribuidora Andina S.A.C.', nombre_comercial: 'Andina Repuestos' }
const BUJIA = repuesto()
const FILTRO = repuesto({ id: 8, sku: 'PRG-FIL-002', nombre: 'Filtro de aceite' })

function editor(extra: Parameters<typeof sesion>[1] = {}) {
  return sesion('almacenero', {
    'GET /proveedores': () => [200, { proveedores: [ANDINA], total: 1, pagina: 1, por_pagina: 25 }],
    'GET /repuestos': (_, consulta) => [200, pagina(consulta.get('q') === 'prg' ? [BUJIA, FILTRO] : [BUJIA])],
    'GET /compras/5': () => [200, ficha()],
    ...extra,
  })
}

const escanear = (codigo: string) => {
  const caja = screen.getByLabelText('Buscar repuesto para agregar')
  fireEvent.change(caja, { target: { value: codigo } })
  fireEvent.submit(caja.closest('form') as HTMLFormElement)
}

async function proveedorElegido() {
  escribir('Buscar proveedor', 'andina')
  await pulsar('Elegir Andina Repuestos')
}

const escrituras = (llamadas: ReturnType<typeof editor>) => llamadas.filter((l) => !l.clave.startsWith('GET'))

describe('nueva compra', () => {
  it('arma el borrador con el lector sin guardar nada antes de tiempo', async () => {
    const llamadas = editor({ 'POST /compras': () => [201, ficha()] })
    abrir('/compras/nueva')

    await screen.findByLabelText('Buscar proveedor')
    await proveedorElegido()
    escribir('Serie', 'F001')
    escribir('Número', '123')
    escribir('Fecha de emisión', '2026-12-22')
    escanear('7501234567890')
    const cantidad = await screen.findByLabelText('Cantidad de Bujía de iridio')
    escribir('Cantidad de Bujía de iridio', '10')
    escribir('Precio unitario de Bujía de iridio (sin IGV)', '12,50')
    expect(fireEvent.keyDown(cantidad, { key: 'Enter' })).toBe(false)
    expect(screen.getByLabelText('Precio unitario de Bujía de iridio (sin IGV)')).toHaveFocus()
    fireEvent.keyDown(screen.getByLabelText('Precio unitario de Bujía de iridio (sin IGV)'), { key: 'Enter' })
    expect(screen.getByLabelText('Buscar repuesto para agregar')).toHaveFocus()
    fireEvent.keyDown(screen.getByLabelText('Número'), { key: 'Enter' })
    expect(escrituras(llamadas)).toHaveLength(0)

    await pulsar('Guardar borrador')

    expect(await screen.findByRole('button', { name: 'Registrar compra' })).toBeInTheDocument()
    expect(escrituras(llamadas)).toHaveLength(1)
    expect(escrituras(llamadas)[0]?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
    expect(escrituras(llamadas)[0]?.cuerpo).toEqual({
      proveedor_id: 4,
      tipo_documento: '01',
      serie: 'F001',
      numero: '123',
      fecha_emision: '2026-12-22',
      moneda: 'PEN',
      tipo_cambio: null,
      precios_con_igv: false,
      total_documento: null,
      lineas: [{ repuesto_id: 7, cantidad: '10', precio_unitario: '12.50' }],
    })
  })

  it('leer dos veces el mismo repuesto no lo repite', async () => {
    editor()
    abrir('/compras/nueva')

    await screen.findByLabelText('Buscar repuesto para agregar')
    escanear('90919-01253')
    await screen.findByLabelText('Cantidad de Bujía de iridio')
    escanear('90919-01253')

    expect(await screen.findByText('Bujía de iridio ya está en la compra.')).toBeInTheDocument()
    expect(screen.getAllByLabelText('Cantidad de Bujía de iridio')).toHaveLength(1)
  })

  it('con varios resultados deja elegir, y se puede quitar una línea', async () => {
    editor()
    abrir('/compras/nueva')

    await screen.findByLabelText('Buscar repuesto para agregar')
    escanear('prg')
    await pulsar('Agregar Filtro de aceite')
    expect(await screen.findByLabelText('Cantidad de Filtro de aceite')).toBeInTheDocument()

    await pulsar('Quitar Filtro de aceite')

    expect(screen.queryByLabelText('Cantidad de Filtro de aceite')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Buscar repuesto para agregar')).toHaveFocus()
  })

  it('pide tipo de cambio en dólares y solo la factura pregunta por el IGV', async () => {
    editor()
    abrir('/compras/nueva')

    expect(await screen.findByLabelText('Los precios ya incluyen IGV')).toBeInTheDocument()
    expect(screen.queryByLabelText('Tipo de cambio')).not.toBeInTheDocument()
    escribir('Moneda', 'USD')
    escribir('Tipo de documento', '03')

    expect(screen.getByLabelText('Tipo de cambio')).toBeInTheDocument()
    expect(screen.queryByLabelText('Los precios ya incluyen IGV')).not.toBeInTheDocument()
  })

  it('el precio de cada línea dice en qué moneda va y si incluye IGV', async () => {
    editor()
    abrir('/compras/nueva')

    await screen.findByLabelText('Buscar repuesto para agregar')
    escanear('90919-01253')
    expect(await screen.findByText('Precio unit. (S/) (sin IGV)')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Los precios ya incluyen IGV'))
    expect(screen.getByText('Precio unit. (S/) (con IGV)')).toBeInTheDocument()

    escribir('Moneda', 'USD')
    escribir('Tipo de documento', '03')
    expect(screen.getByText('Precio unit. (US$) (con IGV)')).toBeInTheDocument()
    expect(screen.getByLabelText('Precio unitario de Bujía de iridio (con IGV)')).toBeInTheDocument()

    // En otro documento no se sabe si hay IGV: no se afirma nada.
    escribir('Tipo de documento', '00')
    expect(screen.getByText('Precio unit. (US$)')).toBeInTheDocument()
    expect(screen.getByLabelText('Precio unitario de Bujía de iridio')).toBeInTheDocument()
  })

  it('muestra junto a cada campo lo que la API rechazó', async () => {
    editor({
      'POST /compras': () => [
        422,
        { message: 'x', errors: { proveedor_id: ['Elige el proveedor.'], 'lineas.0.cantidad': ['Falta la cantidad.'] } },
      ],
    })
    abrir('/compras/nueva')

    await screen.findByLabelText('Buscar repuesto para agregar')
    escanear('90919-01253')
    await screen.findByLabelText('Cantidad de Bujía de iridio')
    await pulsar('Guardar borrador')

    expect(await screen.findByText('Falta la cantidad.')).toBeInTheDocument()
    expect(screen.getByText('Elige el proveedor.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Cantidad de Bujía de iridio')).toHaveFocus())
  })
})

describe('corregir un borrador', () => {
  it('parte de lo guardado y reemplaza el documento', async () => {
    const llamadas = editor({ 'PUT /compras/5': () => [200, ficha()] })
    abrir('/compras/5/editar')

    expect(await screen.findByLabelText('Serie')).toHaveValue('F001')
    expect(screen.getByLabelText('Cantidad de Bujía de iridio')).toHaveValue('10')
    expect(screen.getByLabelText('Precio unitario de Bujía de iridio (sin IGV)')).toHaveValue('12.5')
    expect(screen.getByLabelText('Total impreso')).toHaveValue('147.50')
    escribir('Cantidad de Bujía de iridio', '8')
    escribir('Total impreso', '')
    await pulsar('Guardar borrador')

    expect(await screen.findByRole('button', { name: 'Registrar compra' })).toBeInTheDocument()
    expect(escrituras(llamadas).map((l) => l.clave)).toEqual(['PUT /compras/5'])
    expect(escrituras(llamadas)[0]?.cuerpo).toMatchObject({ lineas: [{ repuesto_id: 7, cantidad: '8', precio_unitario: '12.5' }] })
    expect(within(document.body).getByText('Borrador guardado.')).toBeInTheDocument()
  })
})
