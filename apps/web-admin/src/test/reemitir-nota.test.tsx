import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { enviados, paginado } from '@/test/caja'
import { pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'
import { VENTA, ventas } from '@/test/ventas'

const REEMITIR = 'POST /comprobantes/40/reemision'
const RECHAZADA = {
  id: 40,
  serie: 'BC01',
  numero: 1,
  total: '26.18',
  devolucion_medio: 'efectivo',
  estado_sunat: 'rechazado',
  rechazo: '2800 · Dato no válido',
  reemplaza_id: null,
  fecha: '2026-03-11T15:00:00+00:00',
  motivo: 'Pieza equivocada',
  devolver: '26.20',
}
const NUEVA = { ...RECHAZADA, id: 41, numero: 2, devolucion_medio: null, devolver: '0.00', estado_sunat: 'pendiente', rechazo: null, reemplaza_id: 40 }
const CON_RECHAZO = { ...VENTA, comprobante: { tipo: '03', serie: 'B001', numero: 7, estado_sunat: 'aceptado' }, notas: [RECHAZADA] }

const detalle = (venta: object, extra: Parameters<typeof servidor>[0] = {}, rol: 'admin' | 'vendedor' = 'admin') =>
  ventas('/ventas/12', rol, { 'GET /ventas/12': () => [200, { venta }], ...extra })
const renglones = async () => within(await screen.findByRole('region', { name: 'Notas de crédito' })).getAllByRole('listitem')

describe('volver a emitir una nota rechazada', () => {
  it('dice por qué la rechazaron, la emite de nuevo y enlaza las dos', async () => {
    let venta: object = CON_RECHAZO
    const llamadas = ventas('/ventas/12', 'admin', {
      'GET /ventas/12': () => [200, { venta }],
      [REEMITIR]: () => {
        venta = { ...CON_RECHAZO, notas: [RECHAZADA, NUEVA] }
        return [201, { nota: NUEVA }]
      },
    })
    expect(await screen.findByText(/2800 · Dato no válido/)).toBeInTheDocument()
    await pulsar('Volver a emitir BC01-1')

    expect(await screen.findByText('Nota de crédito BC01-2 emitida en lugar de BC01-1.')).toBeInTheDocument()
    expect(enviados(llamadas, REEMITIR)[0]?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
    await waitFor(async () => expect(await renglones()).toHaveLength(2))
    const [primera, segunda] = await renglones()
    expect(primera).toHaveTextContent('Reemplazada por BC01-2')
    expect(primera).toHaveTextContent('S/ 26.20 en efectivo')
    expect(segunda).toHaveTextContent('Reemplaza a BC01-1')
    expect(segunda).not.toHaveTextContent('Venta anulada')
    expect(screen.queryByRole('button', { name: /Volver a emitir/ })).toBeNull()
    expect(screen.getByRole('group', { name: 'Ticket BC01-2' })).toBeInTheDocument()
  })

  it('si no se puede, lo dice y deja reintentar', async () => {
    detalle(CON_RECHAZO, { [REEMITIR]: () => [422, { message: 'Falta registrar la serie de nota de crédito de boleta en «Tienda».' }] })
    await pulsar('Volver a emitir BC01-1')

    expect(await screen.findByRole('alert')).toHaveTextContent('Falta registrar la serie')
    expect(screen.getByRole('button', { name: 'Volver a emitir BC01-1' })).toBeEnabled()
  })

  it('el vendedor no la vuelve a emitir', async () => {
    detalle({ ...CON_RECHAZO, caja_abierta: false }, {}, 'vendedor')

    await renglones()
    expect(screen.queryByRole('button', { name: /Volver a emitir/ })).toBeNull()
  })

  it('la lista de comprobantes dice cuál reemplaza a cuál', async () => {
    localStorage.setItem('progreso.token', '1|abc')
    const fila = {
      id: 40, tipo: '07', serie: 'BC01', numero: 1, total: '26.18', estado_sunat: 'rechazado', venta_id: 12, fecha: RECHAZADA.fecha,
      cliente: 'CLIENTES VARIOS', documento: null, codigo: '2800', detalle: 'Dato no válido', modifica: 'B001-7', reemplaza: null,
      reemplazada_por: 'BC01-2', venta_anulada: false, tiene_xml: true, tiene_cdr: false, archivo: '20000001016-07-BC01-1',
    }
    servidor({
      'GET /sesion': () => [200, { usuario: persona('contador') }],
      'GET /comprobantes': () => [200, paginado('comprobantes', [{ ...fila, id: 41, numero: 2, estado_sunat: 'aceptado', reemplaza: 'BC01-1', reemplazada_por: null }, fila])],
      'GET /comprobantes/resumen': () => [200, { pendientes: 0, pendiente_desde: null, rechazados: 0 }],
    })
    abrir('/comprobantes')

    expect(await screen.findByText('Reemplaza a BC01-1')).toBeInTheDocument()
    expect(screen.getByText('Reemplazada por BC01-2')).toBeInTheDocument()
  })
})
