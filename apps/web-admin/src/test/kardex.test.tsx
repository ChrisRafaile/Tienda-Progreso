import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Movimiento } from '@/features/inventario/kardex/tipos'
import { catalogo, escribir, pulsar, repuesto } from '@/test/repuestos'
import { abrir, type servidor } from '@/test/servidor'

const AJUSTE: Movimiento = {
  id: 41,
  fecha: '2026-03-10T04:30:00.000000Z',
  tipo: 'ajuste',
  cantidad: '-3.000',
  stock_resultante: '7.000',
  motivo: 'Se rompió en el anaquel',
  usuario: 'Rosa Quispe',
  documento: null,
}
const COMPRA: Movimiento = {
  ...AJUSTE,
  id: 40,
  tipo: 'compra',
  cantidad: '10.000',
  stock_resultante: '10.000',
  motivo: null,
  documento: { compra_id: 5, tipo_documento: '01', serie: 'F001', numero: '123', proveedor: 'Andina Repuestos' },
}

const RUTA = 'GET /repuestos/7/kardex'
const lista = (movimientos: Movimiento[], extra: { total?: number; pagina?: number } = {}) => ({
  movimientos,
  total: movimientos.length,
  pagina: 1,
  por_pagina: 10,
  ...extra,
})
const seccion = () => screen.findByRole('region', { name: 'Kardex' })
const pedidos = (llamadas: ReturnType<typeof servidor>) => llamadas.filter((l) => l.clave === RUTA)
const ultimo = (llamadas: ReturnType<typeof servidor>) => pedidos(llamadas).at(-1)?.consulta.toString()

async function abrirCon(rutas: Parameters<typeof servidor>[0] = { [RUTA]: () => [200, lista([AJUSTE, COMPRA])] }) {
  const llamadas = catalogo('admin', [repuesto()], rutas)
  abrir('/catalogo/7')
  const kardex = await seccion()

  return { llamadas, kardex }
}

describe('kardex en la ficha', () => {
  it('muestra fecha de Lima, movimiento, cantidad con signo, stock, quién, motivo y documento', async () => {
    const { kardex } = await abrirCon()

    const ajuste = (await within(kardex).findByText('Se rompió en el anaquel')).closest('tr') as HTMLElement
    expect(ajuste).toHaveTextContent('09/03/2026')
    expect(ajuste).toHaveTextContent('Ajuste')
    expect(ajuste).toHaveTextContent('−3')
    expect(ajuste).toHaveTextContent('7')
    expect(ajuste).toHaveTextContent('Rosa Quispe')

    const documento = within(kardex).getByRole('link', { name: 'Factura F001-123' })
    expect(documento).toHaveAttribute('href', '/compras/5')
    expect(documento.closest('tr')).toHaveTextContent('+10')
    expect(documento.closest('tr')).toHaveTextContent('Andina Repuestos')
  })

  it('lo ve el almacenero', async () => {
    catalogo('almacenero')
    abrir('/catalogo/7')

    expect(await seccion()).toBeInTheDocument()
  })

  it.each(['vendedor', 'contador'] as const)('el %s no lo ve ni se pide', async (rol) => {
    const llamadas = catalogo(rol, [repuesto({ costo_promedio: undefined })])
    abrir('/catalogo/7')

    expect(await screen.findByRole('region', { name: 'Vehículos compatibles' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Kardex' })).not.toBeInTheDocument()
    expect(pedidos(llamadas)).toHaveLength(0)
  })

  it('pasa de página y, al filtrar por tipo, vuelve a la primera', async () => {
    const { llamadas, kardex } = await abrirCon({
      [RUTA]: (_, consulta) => [200, lista([AJUSTE], { total: 25, pagina: Number(consulta.get('page') ?? 1) })],
    })

    fireEvent.click(await within(kardex).findByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(ultimo(llamadas)).toBe('page=2'))
    escribir('Tipo de movimiento', 'ajuste')

    await waitFor(() => expect(ultimo(llamadas)).toBe('tipo=ajuste&page=1'))
  })

  it('filtra por fechas sin pedir años a medio escribir', async () => {
    const { llamadas, kardex } = await abrirCon()
    await within(kardex).findByText('Se rompió en el anaquel')

    escribir('Desde', '0202-03-01')
    escribir('Desde', '2026-03-01')
    escribir('Hasta', '2026-03-09')

    await waitFor(() => expect(ultimo(llamadas)).toBe('desde=2026-03-01&hasta=2026-03-09&page=1'))
    expect(pedidos(llamadas).some((l) => l.consulta.get('desde')?.startsWith('0'))).toBe(false)
  })

  it('un rango al revés se avisa y no se envía', async () => {
    const { llamadas, kardex } = await abrirCon()
    await within(kardex).findByText('Se rompió en el anaquel')

    escribir('Desde', '2026-03-10')
    escribir('Hasta', '2026-03-09')

    expect(await within(kardex).findByText('Es anterior a la fecha inicial.')).toBeInTheDocument()
    await waitFor(() => expect(ultimo(llamadas)).toBe('desde=2026-03-10&page=1'))
  })

  it('sin movimientos ofrece ir al conteo', async () => {
    const { kardex } = await abrirCon({ [RUTA]: () => [200, lista([])] })

    expect(await within(kardex).findByText('Este repuesto todavía no tiene movimientos.')).toBeInTheDocument()
    expect(within(kardex).getByRole('link', { name: 'Ir al conteo inicial' })).toHaveAttribute('href', '/conteo')
  })

  it('si los filtros no dejan nada, se pueden quitar', async () => {
    const { llamadas, kardex } = await abrirCon({ [RUTA]: (_, consulta) => [200, lista(consulta.has('tipo') ? [] : [AJUSTE])] })
    await within(kardex).findByText('Se rompió en el anaquel')

    escribir('Tipo de movimiento', 'compra')
    expect(await within(kardex).findByText('Ningún movimiento con esos filtros.')).toBeInTheDocument()
    await pulsar('Quitar filtros')

    expect(await within(kardex).findByText('Se rompió en el anaquel')).toBeInTheDocument()
    expect(screen.getByLabelText('Tipo de movimiento')).toHaveValue('')
    expect(ultimo(llamadas)).toBe('page=1')
  })

  it('si falla, deja reintentar', async () => {
    let caido = true
    const { kardex } = await abrirCon({ [RUTA]: () => (caido ? [500, {}] : [200, lista([AJUSTE])]) })
    expect(await within(kardex).findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')

    caido = false
    fireEvent.click(within(kardex).getByRole('button', { name: 'Reintentar' }))

    expect(await within(kardex).findByText('Se rompió en el anaquel')).toBeInTheDocument()
  })

  it('después de un ajuste se vuelve a leer', async () => {
    let stock = '4.000'
    const { llamadas, kardex } = await abrirCon({
      'GET /repuestos/7': () => [200, { repuesto: repuesto({ stock_actual: stock }) }],
      'POST /repuestos/7/ajustes': () => {
        stock = '5.000'
        return [201, { stock_actual: stock }]
      },
      [RUTA]: () => [200, lista([AJUSTE])],
    })
    await within(kardex).findByText('Se rompió en el anaquel')

    await pulsar('Ajustar stock')
    escribir('Qué pasó', 'entrada')
    escribir('Cantidad', '1')
    escribir('Motivo', 'Apareció uno')
    await pulsar('Guardar ajuste')

    await waitFor(() => expect(pedidos(llamadas)).toHaveLength(2))
  })
})
