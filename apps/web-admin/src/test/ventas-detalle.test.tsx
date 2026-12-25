import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { dato, enviados } from '@/test/caja'
import { escribir, pulsar } from '@/test/repuestos'
import type { servidor } from '@/test/servidor'
import { VENTA, ventas } from '@/test/ventas'

const ANULACION = 'POST /ventas/12/anulacion'
const BOTON = 'Anular venta'
const CERRADA = 'La caja de esta venta ya se cerró: se corrige con nota de crédito.'

const detalle = (cambios: Partial<Record<keyof typeof VENTA, unknown>> = {}, rol: 'admin' | 'vendedor' = 'admin', extra: Parameters<typeof servidor>[0] = {}) =>
  ventas('/ventas/12', rol, { 'GET /ventas/12': () => [200, { venta: { ...VENTA, ...cambios } }], ...extra })

describe('detalle de una venta', () => {
  it('trae líneas, totales y pagos, sin costos', async () => {
    detalle()

    expect(await screen.findByRole('heading', { name: 'Venta n.° 12' })).toBeInTheDocument()
    const linea = screen.getByRole('link', { name: 'Bujía de iridio' }).closest('tr')
    expect(linea).toHaveTextContent('PRG-BUJ-001')
    expect(linea).toHaveTextContent('S/ 27.20')
    expect(linea).toHaveTextContent('S/ 52.35')
    expect(dato('Total')).toHaveTextContent('S/ 52.35')
    expect(dato('IGV')).toHaveTextContent('S/ 7.99')
    expect(dato('Rebajas')).toHaveTextContent('S/ 2.05')
    expect(dato('De ellas, redondeo')).toHaveTextContent('S/ 0.05')
    expect(dato('Yape')).toHaveTextContent('S/ 20.00')
    expect(dato('Yape')).toHaveTextContent('A-55')
    expect(dato('Efectivo')).toHaveTextContent('S/ 32.30')
    expect(screen.getByRole('main').textContent).not.toMatch(/costo/i)
  })

  it('el vendedor no anula, y lo de la caja abierta se lo explica', async () => {
    ventas('/ventas/12', 'vendedor', {
      'GET /ventas/12': () => [403, { message: 'Las ventas de la caja abierta se ven cuando se cierra.' }],
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Las ventas de la caja abierta se ven cuando se cierra.')
    expect(screen.queryByRole('button', { name: BOTON })).toBeNull()
  })

  it('el vendedor tampoco ve el botón en una venta cerrada', async () => {
    detalle({ caja_abierta: false }, 'vendedor')

    await screen.findByRole('heading', { name: 'Venta n.° 12' })
    expect(screen.queryByRole('button', { name: BOTON })).toBeNull()
    expect(screen.queryByText(CERRADA)).toBeNull()
  })

  it('con la caja cerrada el admin ya no puede anular', async () => {
    detalle({ caja_abierta: false })

    expect(await screen.findByText(CERRADA)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: BOTON })).toBeNull()
  })

  it('anula con motivo y clave, y muestra cómo quedó', async () => {
    const anulada = { ...VENTA, estado: 'anulada', anulada_en: '2026-03-10T05:00:00+00:00', anulada_motivo: 'Se cobró dos veces' }
    let venta: unknown = VENTA
    const llamadas = ventas('/ventas/12', 'admin', {
      'GET /ventas/12': () => [200, { venta }],
      [ANULACION]: () => {
        venta = anulada
        return [200, { venta: anulada }]
      },
    })
    await pulsar(BOTON)

    expect(screen.getByLabelText('Motivo de la anulación')).toHaveFocus()
    expect(screen.getByText(/devuelve el dinero al cliente/i)).toBeInTheDocument()
    expect(fireEvent.keyDown(screen.getByLabelText('Motivo de la anulación'), { key: 'Enter' })).toBe(false)
    expect(enviados(llamadas, ANULACION)).toHaveLength(0)
    escribir('Motivo de la anulación', ' Se cobró dos veces ')
    await pulsar('Confirmar anulación')

    expect(await screen.findByText('Venta n.° 12 anulada.')).toBeInTheDocument()
    expect(await screen.findByText(/10\/03\/2026, 00:00: Se cobró dos veces/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: BOTON })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Venta n.° 12' })).toHaveFocus()
    expect(enviados(llamadas, ANULACION)[0]?.cuerpo).toEqual({ motivo: 'Se cobró dos veces' })
    expect(enviados(llamadas, ANULACION)[0]?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
  })

  it('si la caja se cerró entretanto, dice por qué y al cancelar vuelve a mirar', async () => {
    let abierta = true
    ventas('/ventas/12', 'admin', {
      'GET /ventas/12': () => [200, { venta: { ...VENTA, caja_abierta: abierta } }],
      [ANULACION]: () => {
        abierta = false
        return [422, { message: CERRADA }]
      },
    })
    await pulsar(BOTON)
    escribir('Motivo de la anulación', 'Cliente devolvió')
    await pulsar('Confirmar anulación')

    expect(await screen.findByRole('alert')).toHaveTextContent(CERRADA)
    await pulsar('Cancelar')

    expect(await screen.findByText(CERRADA)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: BOTON })).toBeNull()
  })

  it('una venta que no existe lo dice', async () => {
    ventas('/ventas/12', 'admin', { 'GET /ventas/12': () => [404, { message: 'No query results' }] })

    expect(await screen.findByText('Esa venta no existe.')).toBeInTheDocument()
  })
})
