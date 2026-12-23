import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Costo } from '@/features/compras/costos/tipos'
import { catalogo, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const COSTO: Costo = {
  id: 31,
  compra_id: 5,
  fecha_emision: '2026-12-22',
  proveedor: 'Andina Repuestos',
  tipo_documento: '01',
  serie: 'F001',
  numero: '123',
  cantidad: '10.000',
  costo_soles: '12.5000',
}

const historial = (costos: Costo[], extra: { total?: number; pagina?: number } = {}) => ({
  costos,
  total: costos.length,
  pagina: 1,
  por_pagina: 10,
  ...extra,
})

const seccion = () => screen.findByRole('region', { name: 'Historial de costos' })

describe('historial de costos en la ficha', () => {
  it('muestra fecha, proveedor, documento, cantidad y costo en soles', async () => {
    catalogo('admin', [repuesto()], {
      'GET /repuestos/7/costos': () => [200, historial([COSTO, { ...COSTO, id: 32, compra_id: 6, tipo_documento: '03', serie: 'B004', numero: '77', costo_soles: '31.5000' }])],
    })
    abrir('/catalogo/7')

    const fila = (await within(await seccion()).findByRole('link', { name: 'Factura F001-123' })).closest('tr') as HTMLElement
    expect(fila).toHaveTextContent('22/12/2026')
    expect(fila).toHaveTextContent('Andina Repuestos')
    expect(fila).toHaveTextContent('10')
    expect(fila).toHaveTextContent('S/ 12.50')
    expect(within(await seccion()).getByRole('link', { name: 'Boleta B004-77' })).toHaveAttribute('href', '/compras/6')
  })

  it('el contador ve los costos, pero no puede abrir la compra', async () => {
    catalogo('contador', [repuesto()], { 'GET /repuestos/7/costos': () => [200, historial([COSTO])] })
    abrir('/catalogo/7')

    expect(await within(await seccion()).findByText('Factura F001-123')).toBeInTheDocument()
    expect(within(await seccion()).queryByRole('link')).not.toBeInTheDocument()
  })

  it('el vendedor no ve el historial ni se pide', async () => {
    const llamadas = catalogo('vendedor', [repuesto({ costo_promedio: undefined })])
    abrir('/catalogo/7')

    expect(await screen.findByRole('region', { name: 'Vehículos compatibles' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Historial de costos' })).not.toBeInTheDocument()
    expect(llamadas.some((l) => l.clave === 'GET /repuestos/7/costos')).toBe(false)
  })

  it('sin compras lo dice y lleva a registrar una', async () => {
    catalogo('almacenero')
    abrir('/catalogo/7')

    expect(await within(await seccion()).findByText('Todavía no hay compras registradas de este repuesto.')).toBeInTheDocument()
    expect(within(await seccion()).getByRole('link', { name: 'Registrar compra' })).toHaveAttribute('href', '/compras/nueva')
  })

  it('si falla, permite reintentar', async () => {
    let intento = 0
    catalogo('admin', [repuesto()], {
      'GET /repuestos/7/costos': () => (intento++ === 0 ? [500, { message: 'Se cayó.' }] : [200, historial([COSTO])]),
    })
    abrir('/catalogo/7')

    expect(await within(await seccion()).findByRole('alert')).toBeInTheDocument()
    await pulsar('Reintentar')
    expect(await within(await seccion()).findByRole('link', { name: 'Factura F001-123' })).toBeInTheDocument()
  })

  it('pasa de página', async () => {
    const llamadas = catalogo('admin', [repuesto()], {
      'GET /repuestos/7/costos': (_, consulta) => {
        const pagina = Number(consulta.get('pagina') ?? 1)
        return [200, historial([{ ...COSTO, numero: String(pagina) }], { total: 11, pagina })]
      },
    })
    abrir('/catalogo/7')

    await within(await seccion()).findByRole('link', { name: 'Factura F001-1' })
    await pulsar('Siguiente')

    expect(await within(await seccion()).findByRole('link', { name: 'Factura F001-2' })).toBeInTheDocument()
    await waitFor(() => expect(llamadas.filter((l) => l.clave === 'GET /repuestos/7/costos').at(-1)?.consulta.get('pagina')).toBe('2'))
  })
})
