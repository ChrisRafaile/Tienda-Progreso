import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CERRADA, conCaja, dato, enviados, paginado } from '@/test/caja'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir, type servidor } from '@/test/servidor'

describe('historial de cajas', () => {
  const RUTA = 'GET /cajas'
  const ultima = (llamadas: ReturnType<typeof servidor>) => enviados(llamadas, RUTA).at(-1)?.consulta.toString()

  it('muestra cada arqueo con su diferencia y filtra por fechas en el servidor', async () => {
    const llamadas = conCaja(null, { [RUTA]: () => [200, paginado('cajas', [CERRADA], 60)] }, 'admin')
    abrir('/caja/historial')

    const fila = (await screen.findByRole('link', { name: '09/03/2026, 23:30' })).closest('tr')
    expect(fila).toHaveTextContent('Luis Ramos')
    expect(fila).toHaveTextContent('Falta S/ 5.50')
    expect(screen.getByRole('link', { name: '09/03/2026, 23:30' })).toHaveAttribute('href', '/caja/3')

    await pulsar('Siguiente')
    await waitFor(() => expect(ultima(llamadas)).toBe('page=2'))
    escribir('Desde', '2026-03-01')
    await waitFor(() => expect(ultima(llamadas)).toBe('desde=2026-03-01&page=1'))
    escribir('Hasta', '2026-02-01')
    await screen.findByText('Es anterior a la fecha inicial.')
    expect(ultima(llamadas)).toBe('desde=2026-03-01&page=1')
  })

  it('sin cajas lo dice y lleva a la caja', async () => {
    conCaja(null, { [RUTA]: () => [200, paginado('cajas', [])] })
    abrir('/caja/historial')

    expect(await screen.findByText('Todavía no hay cajas.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir a la caja' })).toHaveAttribute('href', '/caja')
  })

  it('si falla, explica y deja reintentar', async () => {
    let intentos = 0
    conCaja(null, { [RUTA]: () => (intentos++ === 0 ? [500, {}] : [200, paginado('cajas', [CERRADA])]) })
    abrir('/caja/historial')
    await screen.findByRole('alert')

    await pulsar('Reintentar')

    expect(await screen.findByRole('link', { name: '09/03/2026, 23:30' })).toBeInTheDocument()
  })

  it('el detalle de una caja cerrada trae el arqueo, los otros medios y la observación', async () => {
    conCaja(null, { 'GET /cajas/3': () => [200, { caja: CERRADA }] })
    abrir('/caja/3')

    await screen.findByRole('heading', { name: 'Arqueo' })
    expect(dato('Ventas en efectivo')).toHaveTextContent('S/ 77.80')
    expect(dato('Contado')).toHaveTextContent('S/ 180.00')
    expect(dato('Yape')).toHaveTextContent('S/ 40.00')
    expect(screen.getByText('Faltó sencillo')).toBeInTheDocument()
    expect(within((await screen.findByText('Pasaje del motorizado')).closest('tr') as HTMLElement).getByText('Egreso')).toBeInTheDocument()
  })
})
