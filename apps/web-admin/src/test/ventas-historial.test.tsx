import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { enviados, paginado } from '@/test/caja'
import { escribir, pulsar } from '@/test/repuestos'
import type { servidor } from '@/test/servidor'
import { FILA, ventas } from '@/test/ventas'

const RUTA = 'GET /ventas'
const ultima = (llamadas: ReturnType<typeof servidor>) => enviados(llamadas, RUTA).at(-1)?.consulta.toString()
const CIERRE = /las de la caja abierta aparecen cuando se cierra/i

describe('historial de ventas', () => {
  it('muestra quién vendió, cómo se pagó y cuánto, con la fecha de Lima', async () => {
    ventas('/ventas', 'admin', {
      [RUTA]: () => [200, paginado('ventas', [FILA, { ...FILA, id: 11, estado: 'anulada' }])],
    })

    const enlace = await screen.findByRole('link', { name: 'Venta n.° 12' })
    expect(enlace).toHaveAttribute('href', '/ventas/12')
    const fila = enlace.closest('tr')
    expect(fila).toHaveTextContent('09/03/2026, 23:30')
    expect(fila).toHaveTextContent('Luis Ramos')
    expect(fila).toHaveTextContent('Yape, Efectivo')
    expect(fila).toHaveTextContent('S/ 52.35')
    expect(screen.getByRole('link', { name: 'Venta n.° 11' }).closest('tr')).toHaveTextContent('Anulada')
    expect(screen.queryByText(CIERRE)).toBeNull()
  })

  it('al vendedor le avisa que faltan las de la caja abierta', async () => {
    ventas('/ventas', 'vendedor', { [RUTA]: () => [200, paginado('ventas', [])] })

    expect(await screen.findByText(CIERRE)).toBeInTheDocument()
    expect(await screen.findByText('Todavía no hay ventas de cajas cerradas.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ventas' })).toBeInTheDocument()
  })

  it('filtra y pagina en el servidor', async () => {
    const llamadas = ventas('/ventas', 'admin', { [RUTA]: () => [200, paginado('ventas', [FILA], 60)] })
    await screen.findByRole('link', { name: 'Venta n.° 12' })
    await screen.findByRole('option', { name: 'Luis Ramos' })

    await pulsar('Siguiente')
    await waitFor(() => expect(ultima(llamadas)).toBe('page=2'))
    escribir('Medio de pago', 'yape')
    await waitFor(() => expect(ultima(llamadas)).toBe('medio=yape&page=1'))
    escribir('Vendedor', '4')
    escribir('Estado', 'anulada')
    escribir('Desde', '2026-03-01')
    await waitFor(() => expect(ultima(llamadas)).toBe('desde=2026-03-01&medio=yape&vendedor=4&estado=anulada&page=1'))
    escribir('Hasta', '2026-02-01')
    await screen.findByText('Es anterior a la fecha inicial.')
    expect(ultima(llamadas)).not.toContain('hasta')
    expect(enviados(llamadas, 'GET /ventas/vendedores')).toHaveLength(1)
    expect(enviados(llamadas, 'GET /ventas/vendedores')[0]?.consulta.get('per_page')).toBe('100')
  })

  it('toma los filtros de la dirección y deja quitarlos', async () => {
    const llamadas = ventas('/ventas?medio=plin&estado=anulada', 'admin', {
      [RUTA]: () => [200, paginado('ventas', [])],
    })

    expect(await screen.findByText('Ninguna venta coincide.')).toBeInTheDocument()
    expect(ultima(llamadas)).toBe('medio=plin&estado=anulada&page=1')
    expect(screen.getByLabelText('Medio de pago')).toHaveValue('plin')
    await pulsar('Quitar filtros')

    await waitFor(() => expect(ultima(llamadas)).toBe('page=1'))
    expect(await screen.findByText('Todavía no hay ventas.')).toBeInTheDocument()
  })

  it('si falla la lista deja reintentar; sin vendedores igual se ve', async () => {
    let intentos = 0
    ventas('/ventas', 'admin', {
      [RUTA]: () => (intentos++ === 0 ? [500, {}] : [200, paginado('ventas', [FILA])]),
      'GET /ventas/vendedores': () => [500, {}],
    })
    await screen.findByRole('alert')

    await pulsar('Reintentar')

    expect(await screen.findByRole('link', { name: 'Venta n.° 12' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('el almacén no entra', async () => {
    const llamadas = ventas('/ventas', 'almacenero')

    await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })
    expect(screen.queryByRole('link', { name: 'Ventas' })).toBeNull()
    expect(enviados(llamadas, RUTA)).toHaveLength(0)
  })
})
