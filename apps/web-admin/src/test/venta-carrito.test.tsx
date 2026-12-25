import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { escribir, pulsar, repuesto } from '@/test/repuestos'
import { BUJIA, buscador, cifra, leer, mostrador } from '@/test/venta'

const cantidadDe = (nombre: string) => screen.getByLabelText<HTMLInputElement>(`Cantidad de ${nombre}`)

describe('armar la venta', () => {
  it('cada lectura agrega una unidad y el foco sigue en el buscador', async () => {
    mostrador()

    await leer('PRG-BUJ-001')
    await waitFor(() => expect(cantidadDe('Bujía de iridio').value).toBe('1'))
    await leer('PRG-BUJ-001')
    await waitFor(() => expect(cantidadDe('Bujía de iridio').value).toBe('2'))
    await leer('PRG-FIL-002')

    await screen.findByLabelText('Cantidad de Filtro de aceite')
    expect(cifra('Total')).toBe('S/ 64.70')
    expect(document.activeElement).toBe(buscador())
  })

  it('no agrega un repuesto sin precio', async () => {
    mostrador('vendedor', [repuesto({ ...BUJIA, precio_venta: '0.00' })])

    await leer('PRG-BUJ-001')

    expect(await screen.findByText('Bujía de iridio no tiene precio: lo pone el administrador.')).toBeTruthy()
    expect(screen.queryByLabelText('Cantidad de Bujía de iridio')).toBeNull()
  })

  it('quita líneas y vuelve al buscador', async () => {
    mostrador()
    await leer('PRG-BUJ-001')

    await pulsar('Quitar Bujía de iridio')

    expect(screen.queryByLabelText('Cantidad de Bujía de iridio')).toBeNull()
    expect(document.activeElement).toBe(buscador())
  })

  it('Enter pasa de la cantidad a la rebaja y de ahí al buscador', async () => {
    mostrador()
    await leer('PRG-BUJ-001')
    const cantidad = await screen.findByLabelText('Cantidad de Bujía de iridio')

    cantidad.focus()
    fireEvent.keyDown(cantidad, { key: 'Enter' })
    const rebaja = screen.getByLabelText('Rebaja de Bujía de iridio en soles')
    expect(document.activeElement).toBe(rebaja)
    fireEvent.keyDown(rebaja, { key: 'Enter' })

    expect(document.activeElement).toBe(buscador())
  })

  it('una lectura con el foco en un botón va al buscador, no lo pulsa', async () => {
    mostrador()
    await leer('PRG-BUJ-001')
    const quitar = await screen.findByRole('button', { name: 'Quitar Bujía de iridio' })

    quitar.focus()
    fireEvent.keyDown(quitar, { key: '7' })

    expect(document.activeElement).toBe(buscador())
  })

  it('el vendedor no pasa de 10 % de rebaja; el admin sí', async () => {
    mostrador('vendedor')
    await leer('PRG-FIL-002')
    await screen.findByLabelText('Cantidad de Filtro de aceite')

    escribir('Rebaja de Filtro de aceite en soles', '4,01')
    expect(screen.getByText('Máximo S/ 4.00 (10 %). Más, solo el administrador.')).toBeTruthy()
    escribir('Rebaja de Filtro de aceite en soles', '4')

    expect(screen.queryByText(/Máximo S\//)).toBeNull()
    expect(cifra('Total')).toBe('S/ 36.00')
  })

  it('el admin rebaja más, pero nunca ve el costo', async () => {
    mostrador('admin')
    await leer('PRG-FIL-002')
    await screen.findByLabelText('Cantidad de Filtro de aceite')

    escribir('Rebaja de Filtro de aceite en soles', '15')

    expect(cifra('Total')).toBe('S/ 25.00')
    expect(screen.queryByText(/Máximo S\//)).toBeNull()
    expect(document.body.textContent).not.toMatch(/costo|18\.3/i)
  })
})

describe('cuando no alcanza el stock', () => {
  it('avisa al vendedor y vuelve a mirar el stock', async () => {
    const { hay } = mostrador()
    await leer('PRG-BUJ-001')
    await screen.findByLabelText('Cantidad de Bujía de iridio')
    escribir('Cantidad de Bujía de iridio', '6')

    expect(screen.getByText('En el sistema hay 4.')).toBeTruthy()
    expect(screen.getByText('Pide al administrador un ingreso rápido.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ingreso rápido' })).toBeNull()
    hay[0] = { ...BUJIA, stock_actual: '9.000' }
    await pulsar('Volver a mirar el stock de Bujía de iridio')

    await waitFor(() => expect(screen.queryByText('En el sistema hay 4.')).toBeNull())
  })

  it('el admin hace el ingreso rápido sin salir de la venta', async () => {
    const { llamadas, hay } = mostrador('admin', [BUJIA], {
      'POST /repuestos/7/ingresos-rapidos': () => {
        hay[0] = { ...BUJIA, stock_actual: '14.000' }

        return [201, { stock_actual: '14.000' }]
      },
    })
    await leer('PRG-BUJ-001')
    await screen.findByLabelText('Cantidad de Bujía de iridio')
    escribir('Cantidad de Bujía de iridio', '6')

    await pulsar('Ingreso rápido')
    escribir('Cantidad que llegó', '10')
    escribir('Motivo', 'Llegó hoy, falta la factura')
    await pulsar('Ingresar al stock')

    await waitFor(() => expect(screen.queryByText('En el sistema hay 4.')).toBeNull())
    expect(cantidadDe('Bujía de iridio').value).toBe('6')
    expect(llamadas.find((l) => l.clave === 'POST /repuestos/7/ingresos-rapidos')?.cuerpo).toMatchObject({ cantidad: '10' })
  })
})

describe('quién vende', () => {
  it('con la caja cerrada manda a abrirla', async () => {
    mostrador('vendedor', [BUJIA], { 'GET /cajas/actual': () => [200, { caja: null }] })

    expect(await screen.findByText('La caja está cerrada.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir a la caja' }).getAttribute('href')).toBe('/caja')
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('el almacenero no tiene mostrador', async () => {
    mostrador('almacenero')

    expect(await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /^Vender/ })).toBeNull()
  })
})
