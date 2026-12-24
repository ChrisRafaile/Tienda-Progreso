import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { BajoMinimo } from '@/features/inventario/minimo/tipos'
import { catalogo, escribir, pulsar, repuesto } from '@/test/repuestos'
import { abrir, type servidor } from '@/test/servidor'

const AGOTADO: BajoMinimo = {
  id: 7,
  sku: 'PRG-BUJ-001',
  nombre: 'Bujía de iridio',
  marca: 'NGK',
  categoria: 'Encendido',
  unidad_medida: 'NIU',
  ubicacion: 'A-03',
  stock_actual: '0.000',
  stock_minimo: '5.000',
}
const POCO: BajoMinimo = { ...AGOTADO, id: 8, sku: 'PRG-FIL-002', nombre: 'Filtro de aire', stock_actual: '3.000', stock_minimo: '10.000' }

const RUTA = 'GET /stock-minimo'
const lista = (repuestos: BajoMinimo[], extra: { total?: number; agotados?: number; pagina?: number } = {}) => ({
  repuestos,
  total: repuestos.length,
  agotados: repuestos.filter((r) => Number(r.stock_actual) === 0).length,
  pagina: 1,
  por_pagina: 25,
  ...extra,
})
const con = (datos: ReturnType<typeof lista>): Parameters<typeof servidor>[0] => ({ [RUTA]: () => [200, datos] })
const pedidos = (llamadas: ReturnType<typeof servidor>) => llamadas.filter((l) => l.clave === RUTA)
const ultimo = (llamadas: ReturnType<typeof servidor>) => pedidos(llamadas).at(-1)?.consulta.toString()
const fila = async (nombre: string) => (await screen.findByRole('link', { name: nombre })).closest('tr') as HTMLElement

function abrirLista(rutas = con(lista([AGOTADO, POCO])), ruta = '/stock-minimo') {
  const llamadas = catalogo('almacenero', [repuesto()], rutas)
  abrir(ruta)

  return llamadas
}

describe('lista de stock mínimo', () => {
  it('muestra cada repuesto con su anaquel, lo que queda, su mínimo y lo que falta', async () => {
    abrirLista()

    const agotado = await fila('Bujía de iridio')
    expect(agotado).toHaveTextContent('PRG-BUJ-001')
    expect(agotado).toHaveTextContent('A-03')
    expect(agotado).toHaveTextContent('Agotado')
    expect(screen.getByRole('link', { name: 'Bujía de iridio' })).toHaveAttribute('href', '/catalogo/7')

    const poco = await fila('Filtro de aire')
    expect(within(poco).getAllByRole('cell').slice(-3).map((c) => c.textContent)).toEqual(['3', '10', '7'])
    expect(poco).not.toHaveTextContent('Agotado')
    expect(screen.getByRole('status')).toHaveTextContent('2 repuestos por reponer, 1 agotado')
  })

  it('a quien está justo en su mínimo no le pone que falta cero', async () => {
    abrirLista(con(lista([{ ...POCO, stock_actual: '10.000' }])))

    const justo = await fila('Filtro de aire')
    expect(within(justo).getAllByRole('cell').at(-1)).toHaveTextContent('—')
  })

  it('filtra en el servidor por texto, categoría y anaquel, desde la primera página', async () => {
    const llamadas = abrirLista(con(lista([AGOTADO], { total: 60 })), '/stock-minimo?page=2')
    await fila('Bujía de iridio')
    expect(ultimo(llamadas)).toBe('page=2')

    escribir('Buscar repuesto', 'bujia')
    await waitFor(() => expect(ultimo(llamadas)).toBe('q=bujia&page=1'))
    await screen.findByRole('option', { name: 'Encendido' })
    escribir('Categoría', 'Encendido')
    await waitFor(() => expect(ultimo(llamadas)).toBe('q=bujia&categoria=Encendido&page=1'))
    escribir('Anaquel', 'A-0')
    await waitFor(() => expect(ultimo(llamadas)).toBe('q=bujia&categoria=Encendido&anaquel=A-0&page=1'))
  })

  it('pasa de página', async () => {
    const llamadas = abrirLista(con(lista([AGOTADO], { total: 60 })))
    await fila('Bujía de iridio')

    await pulsar('Siguiente')

    await waitFor(() => expect(ultimo(llamadas)).toBe('page=2'))
  })

  it('sin nada por reponer lo dice y lleva al catálogo', async () => {
    abrirLista(con(lista([])))

    expect(await screen.findByText('Ningún repuesto está en su mínimo o por debajo.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir al catálogo' })).toHaveAttribute('href', '/catalogo')
  })

  it('cuando los filtros no dejan nada, ofrece quitarlos', async () => {
    const llamadas = abrirLista(con(lista([])), '/stock-minimo?q=zzz&anaquel=B')
    await screen.findByText('Ningún repuesto con esos filtros.')

    await pulsar('Quitar filtros')

    await waitFor(() => expect(ultimo(llamadas)).toBe('page=1'))
    expect(screen.getByLabelText('Anaquel')).toHaveValue('')
    expect(screen.getByLabelText('Buscar repuesto')).toHaveValue('')
  })

  it('si falla, explica y deja reintentar', async () => {
    let intentos = 0
    abrirLista({
      [RUTA]: () => (intentos++ === 0 ? [500, { message: 'x' }] : [200, lista([AGOTADO])]),
    })
    await screen.findByRole('alert')

    await pulsar('Reintentar')

    expect(await screen.findByRole('link', { name: 'Bujía de iridio' })).toBeInTheDocument()
  })

  it.each(['vendedor', 'contador'] as const)('el %s no la ve ni la pide', async (rol) => {
    const llamadas = catalogo(rol, [repuesto()], con(lista([AGOTADO])))
    abrir('/stock-minimo')

    await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })
    expect(screen.queryByRole('link', { name: /Stock mínimo/ })).not.toBeInTheDocument()
    expect(pedidos(llamadas)).toHaveLength(0)
  })
})

describe('resumen en Inicio', () => {
  const resumen = () => screen.findByRole('region', { name: 'Stock mínimo' })

  it('cuenta lo que hay que reponer sin traer la lista', async () => {
    const llamadas = catalogo('admin', [repuesto()], con(lista([AGOTADO], { total: 12, agotados: 3 })))
    abrir('/')

    const caja = await resumen()
    expect(await within(caja).findByText('12 repuestos por reponer')).toBeInTheDocument()
    expect(caja).toHaveTextContent('3 agotados')
    expect(within(caja).getByRole('link', { name: 'Ver la lista' })).toHaveAttribute('href', '/stock-minimo')
    expect(ultimo(llamadas)).toBe('per_page=1')
  })

  it('cuando no falta nada lo dice', async () => {
    catalogo('almacenero', [repuesto()], con(lista([])))
    abrir('/')

    expect(await within(await resumen()).findByText('Nada por reponer.')).toBeInTheDocument()
  })

  it('el vendedor no tiene resumen', async () => {
    const llamadas = catalogo('vendedor', [repuesto()], con(lista([AGOTADO])))
    abrir('/')

    await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })
    expect(screen.queryByRole('region', { name: 'Stock mínimo' })).not.toBeInTheDocument()
    expect(pedidos(llamadas)).toHaveLength(0)
  })
})

describe('aviso en la ficha y en el catálogo', () => {
  const ficha = async (datos: Parameters<typeof repuesto>[0], rol: 'admin' | 'vendedor' = 'admin') => {
    catalogo(rol, [repuesto(datos)])
    abrir('/catalogo/7')
    await screen.findByRole('heading', { level: 1, name: 'Bujía de iridio' })
  }

  it.each([
    [{ stock_actual: '1.000', stock_minimo: '5.000' }, 'Queda 1 y su mínimo es 5: hay que reponer.'],
    [{ stock_actual: '5.000', stock_minimo: '5.000' }, 'Quedan 5 y su mínimo es 5: hay que reponer.'],
    [{ stock_actual: '0.000', stock_minimo: '5.000' }, 'Agotado y su mínimo es 5: hay que reponer.'],
  ])('avisa al llegar al mínimo (%o)', async (datos, mensaje) => {
    await ficha(datos)

    expect(screen.getByText(mensaje)).toBeInTheDocument()
  })

  it.each([
    ['con stock de sobra', { stock_actual: '6.000', stock_minimo: '5.000' }],
    ['sin mínimo puesto', { stock_actual: '0.000', stock_minimo: '0.000' }],
    ['dado de baja', { stock_actual: '0.000', stock_minimo: '5.000', activo: false }],
  ])('no avisa %s', async (_, datos) => {
    await ficha(datos)

    expect(screen.queryByText(/hay que reponer/)).not.toBeInTheDocument()
  })

  it('al vendedor no le pide reponer', async () => {
    await ficha({ stock_actual: '0.000', stock_minimo: '5.000' }, 'vendedor')

    expect(screen.queryByText(/hay que reponer/)).not.toBeInTheDocument()
  })

  it('el catálogo no marca como bajo lo que no tiene mínimo', async () => {
    catalogo('admin', [
      repuesto({ stock_actual: '0.000', stock_minimo: '0.000' }),
      repuesto({ id: 8, nombre: 'Filtro de aire', stock_actual: '2.000', stock_minimo: '5.000' }),
    ])
    abrir('/catalogo')
    await screen.findByRole('link', { name: 'Filtro de aire' })

    const marcadas = screen.getAllByTitle('Stock en o bajo el mínimo')
    expect(marcadas).toHaveLength(1)
    expect(marcadas[0]?.closest('tr')).toHaveTextContent('Filtro de aire')
  })
})
