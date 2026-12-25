import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { imprimirHtml } from '@/features/venta/imprimirHtml'
import { ABIERTA, enviados, paginado } from '@/test/caja'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'
import { FILA, VENTA, ventas } from '@/test/ventas'

vi.mock('@/features/venta/imprimirHtml', () => ({ imprimirHtml: vi.fn() }))

const EMITIR = 'POST /ventas/12/notas-credito'
const BOTON = 'Emitir nota de crédito'
const BOLETA = { tipo: '03', serie: 'B001', numero: 7, estado_sunat: 'aceptado' }
const LINEA = { ...VENTA.lineas[0], devuelto: '0.000', devuelto_total: '0.00' }
const CON_BOLETA = { ...VENTA, comprobante: BOLETA, lineas: [LINEA], notas: [] as unknown[] }
const NOTA = {
  id: 40,
  serie: 'BC01',
  numero: 1,
  total: '26.18',
  devolucion_medio: 'efectivo',
  estado_sunat: 'pendiente',
  fecha: '2026-03-10T05:00:00+00:00',
  motivo: 'Pieza equivocada',
  devolver: '26.20',
}
const DEVUELTA = { ...CON_BOLETA, lineas: [{ ...LINEA, devuelto: '1.000', devuelto_total: '26.18' }], notas: [NOTA] }

type Rutas = Parameters<typeof servidor>[0]

const detalle = (venta: object = CON_BOLETA, extra: Rutas = {}, rol: 'admin' | 'vendedor' = 'admin') =>
  ventas('/ventas/12', rol, { 'GET /ventas/12': () => [200, { venta }], ...extra })

const cantidadDevuelta = () => screen.getByLabelText('Bujía de iridio')
const medio = (valor: string) => fireEvent.change(screen.getByLabelText('Cómo se devuelve el dinero'), { target: { value: valor } })

describe('nota de crédito desde la venta', () => {
  it('una venta con comprobante no se anula: se corrige con nota, con la caja abierta o cerrada', async () => {
    detalle({ ...CON_BOLETA, caja_abierta: false })

    expect(await screen.findByRole('button', { name: BOTON })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anular venta' })).toBeNull()
    expect(screen.getByText(/Boleta B001-7/)).toBeInTheDocument()
  })

  it('devuelve una parte en efectivo, sin que el Enter confirme', async () => {
    let venta: object = CON_BOLETA
    const llamadas = ventas('/ventas/12', 'admin', {
      'GET /ventas/12': () => [200, { venta }],
      [EMITIR]: () => {
        venta = DEVUELTA
        return [201, { nota: NOTA }]
      },
    })
    await pulsar(BOTON)

    expect(cantidadDevuelta()).toHaveFocus()
    expect(screen.getByText('Por devolver: 2.')).toBeInTheDocument()
    escribir('Bujía de iridio', '1')
    medio('efectivo')
    expect(screen.getByRole('status', { name: 'A devolver' })).toHaveTextContent('S/ 26.20')
    escribir('Motivo', 'Pieza equivocada')
    expect(fireEvent.keyDown(screen.getByLabelText('Motivo'), { key: 'Enter' })).toBe(false)
    expect(enviados(llamadas, EMITIR)).toHaveLength(0)
    await pulsar('Confirmar devolución')

    expect(await screen.findByText('Nota de crédito BC01-1 emitida.')).toBeInTheDocument()
    expect(await screen.findByText('Devuelto: 1')).toBeInTheDocument()
    expect(enviados(llamadas, EMITIR)[0]?.cuerpo).toEqual({
      lineas: [{ venta_detalle_id: 1, cantidad: '1' }],
      motivo: 'Pieza equivocada',
      devolucion_medio: 'efectivo',
    })
    expect(enviados(llamadas, EMITIR)[0]?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
  })

  it('devolverlo todo con la caja abierta anula la venta y no pregunta el medio', async () => {
    const llamadas = detalle(CON_BOLETA, { [EMITIR]: () => [201, { nota: { ...NOTA, devolucion_medio: null } }] })
    await pulsar(BOTON)
    await pulsar('Devolver todo')

    expect(cantidadDevuelta()).toHaveValue('2')
    expect(screen.queryByLabelText('Cómo se devuelve el dinero')).toBeNull()
    expect(screen.getByText(/anula la venta/)).toBeInTheDocument()
    escribir('Motivo', 'No debió cobrarse')
    await pulsar('Confirmar devolución')

    expect(await screen.findByText('Nota de crédito BC01-1 emitida.')).toBeInTheDocument()
    expect(enviados(llamadas, EMITIR)[0]?.cuerpo).toEqual({
      lineas: [{ venta_detalle_id: 1, cantidad: '2' }],
      motivo: 'No debió cobrarse',
    })
  })

  it('no envía nada vacío ni más de lo que queda', async () => {
    const llamadas = detalle(DEVUELTA)
    await pulsar(BOTON)
    await pulsar('Confirmar devolución')

    expect(await screen.findByRole('alert')).toHaveTextContent('Escribe cuánto se devuelve.')
    escribir('Bujía de iridio', '2')
    await pulsar('Confirmar devolución')

    expect(screen.getByText('Por devolver: 1.')).toBeInTheDocument()
    await waitFor(() => expect(cantidadDevuelta()).toHaveAccessibleDescription(/Como mucho 1\./))
    expect(enviados(llamadas, EMITIR)).toHaveLength(0)
  })

  it('pone en su campo lo que rechaza la API', async () => {
    detalle(CON_BOLETA, {
      [EMITIR]: () => [422, { message: 'Solo queda 1.', errors: { 'lineas.0.cantidad': ['Solo queda 1.'] } }],
    })
    await pulsar(BOTON)
    escribir('Bujía de iridio', '1')
    medio('yape')
    escribir('Motivo', 'Pieza equivocada')
    await pulsar('Confirmar devolución')

    expect(await screen.findByText('Solo queda 1.')).toBeInTheDocument()
    expect(cantidadDevuelta()).toHaveAttribute('aria-invalid', 'true')
  })

  it('lista las notas emitidas y las imprime', async () => {
    const llamadas = detalle(DEVUELTA, { 'GET /comprobantes/40/ticket': () => [200, { html: '<p>Nota</p>' }] })

    const notas = await screen.findByRole('region', { name: 'Notas de crédito' })
    expect(notas).toHaveTextContent('BC01-1')
    expect(notas).toHaveTextContent('Pieza equivocada')
    expect(notas).toHaveTextContent('Por enviar a SUNAT')
    expect(notas).toHaveTextContent('S/ 26.20 en efectivo')
    await pulsar('Imprimir ticket')

    expect(enviados(llamadas, 'GET /comprobantes/40/ticket')).toHaveLength(1)
    await waitFor(() => expect(vi.mocked(imprimirHtml)).toHaveBeenCalledWith('<p>Nota</p>'))
  })

  it('devuelto todo, ya no ofrece otra nota ni anular', async () => {
    detalle({ ...DEVUELTA, lineas: [{ ...LINEA, devuelto: '2.000', devuelto_total: '52.35' }] })

    await screen.findByRole('region', { name: 'Notas de crédito' })
    expect(screen.queryByRole('button', { name: BOTON })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Anular venta' })).toBeNull()
  })

  it('el vendedor ve la nota, sin emitir ni imprimir', async () => {
    detalle({ ...DEVUELTA, caja_abierta: false }, {}, 'vendedor')

    const notas = await screen.findByRole('region', { name: 'Notas de crédito' })
    expect(within(notas).queryByRole('button')).toBeNull()
    expect(screen.queryByRole('button', { name: BOTON })).toBeNull()
  })

  it('la lista dice qué ventas tienen nota', async () => {
    ventas('/ventas', 'admin', { 'GET /ventas': () => [200, paginado('ventas', [{ ...FILA, con_nota: true }])] })

    expect(await screen.findByText('Con nota de crédito')).toBeInTheDocument()
  })

  it('la caja dice lo devuelto por otros medios, para cotejar', async () => {
    localStorage.setItem('progreso.token', '1|abc')
    const caja = { ...ABIERTA, devuelto_otros: { yape: '26.18', plin: '0.00', tarjeta: '0.00', deposito: '0.00' } }
    servidor({
      'GET /sesion': () => [200, { usuario: persona('admin') }],
      'GET /cajas/actual': () => [200, { caja }],
      'GET /cajas/3/movimientos': () => [200, paginado('movimientos', [])],
    })
    abrir('/caja')

    expect(await screen.findByText('Devuelto por nota de crédito: Yape S/ 26.18.')).toBeInTheDocument()
  })
})
