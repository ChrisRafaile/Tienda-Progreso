import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Rol } from '@/features/acceso/tipos'
import { enviados } from '@/test/caja'
import { pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

const MARGEN = {
  desde: '2026-03-01',
  hasta: '2026-03-15',
  venta: '100.00',
  venta_con_costo: '80.00',
  costo: '48.00',
  margen: '32.00',
  porcentaje: '40.0',
  sin_costo: '20.00',
}
const NADA = { ...MARGEN, venta: '0.00', venta_con_costo: '0.00', costo: '0.00', margen: null, porcentaje: null, sin_costo: '0.00' }
const FILAS = [
  { id: 1, nombre: 'Filtro de aceite', sku: 'PRG-1', unidades: '3.000', venta: '30.00', costo: '18.00', margen: '12.00', porcentaje: '40.0', sin_costo: '0.00' },
  { id: 2, nombre: 'Pastilla de freno', sku: 'PRG-2', unidades: '0.500', venta: '20.00', costo: '0.00', margen: null, porcentaje: null, sin_costo: '20.00' },
]
const lista = (filas: unknown[] = FILAS, total = filas.length, pagina = 1) => ({ filas, total, pagina, por_pagina: 25 })

type Rutas = Parameters<typeof servidor>[0]

function entrar(ruta = '/reportes/margen', rol: Rol = 'admin', extra: Rutas = {}) {
  localStorage.setItem('progreso.token', '1|abc')
  const llamadas = servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /catalogo/opciones': () => [200, { marcas: ['Marca Dos', 'Marca Uno'], categorias: ['Filtros', 'Frenos'] }],
    'GET /reportes/margen': () => [200, MARGEN],
    'GET /reportes/margen/productos': () => [200, lista()],
    ...extra,
  })
  abrir(ruta)

  return llamadas
}

const region = (nombre: string | RegExp) => screen.findByRole('region', { name: nombre })
const fila = async (nombre: string) => (await screen.findByText(nombre)).closest('tr') as HTMLElement
const elegir = (etiqueta: string, valor: string) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } })
const ultima = (llamadas: ReturnType<typeof servidor>, clave: string) => enviados(llamadas, clave).at(-1)?.consulta

describe('margen y productos', () => {
  it('muestra el margen sin IGV y, aparte, lo vendido sin costo conocido', async () => {
    entrar('/reportes/margen', 'contador')

    const margen = await region('Margen del 01/03/2026 al 15/03/2026')
    expect(margen).toHaveTextContent('S/ 32.00')
    expect(margen).toHaveTextContent('40.0 % de lo vendido con costo')
    expect(margen).toHaveTextContent('VendidoS/ 100.00')
    expect(margen).toHaveTextContent('CostoS/ 48.00')
    expect(margen).toHaveTextContent('S/ 20.00 vendidos sin costo conocido no entran en el margen.')
  })

  it('lista lo más vendido, y sin costo conocido no inventa margen', async () => {
    entrar()

    const filtro = await fila('Filtro de aceite')
    expect(filtro).toHaveTextContent('PRG-1')
    expect(filtro).toHaveTextContent('Unidades3')
    expect(filtro).toHaveTextContent('S/ 12.00')
    expect(filtro).toHaveTextContent('40.0 %')
    const pastilla = await fila('Pastilla de freno')
    expect(pastilla).toHaveTextContent('Unidades0.5')
    expect(pastilla).toHaveTextContent('Sin costo conocido')
    expect(pastilla).not.toHaveTextContent('%')
  })

  it('filtra por marca y categoría el margen y la lista, en el servidor', async () => {
    const llamadas = entrar('/reportes/margen?page=2')
    await fila('Filtro de aceite')
    await screen.findByRole('option', { name: 'Marca Uno' })

    elegir('Marca', 'Marca Uno')
    elegir('Categoría', 'Filtros')

    await waitFor(() => expect(ultima(llamadas, 'GET /reportes/margen/productos')?.get('categoria')).toBe('Filtros'))
    const pedida = ultima(llamadas, 'GET /reportes/margen/productos')
    expect([pedida?.get('marca'), pedida?.get('page')]).toEqual(['Marca Uno', '1'])
    expect(ultima(llamadas, 'GET /reportes/margen')?.get('marca')).toBe('Marca Uno')
  })

  it('agrupar, ordenar y pasar de página no vuelven a pedir el margen', async () => {
    const llamadas = entrar('/reportes/margen', 'admin', {
      'GET /reportes/margen/productos': (_, consulta) => [200, lista(FILAS, 60, Number(consulta.get('page')))],
    })
    await fila('Filtro de aceite')

    elegir('Agrupar por', 'marca')
    elegir('Ordenar por', 'importe')
    await waitFor(() => expect(ultima(llamadas, 'GET /reportes/margen/productos')?.get('orden')).toBe('importe'))
    expect(ultima(llamadas, 'GET /reportes/margen/productos')?.get('agrupar')).toBe('marca')
    await pulsar('Siguiente')

    await waitFor(() => expect(ultima(llamadas, 'GET /reportes/margen/productos')?.get('page')).toBe('2'))
    expect(screen.getByRole('columnheader', { name: 'Marca' })).toBeInTheDocument()
    expect(enviados(llamadas, 'GET /reportes/margen')).toHaveLength(1)
  })

  it('pasa de las ventas al margen con las mismas fechas', async () => {
    const llamadas = entrar('/reportes/margen?desde=2026-02-01&hasta=2026-02-28')
    await fila('Filtro de aceite')

    const pestanas = within(screen.getByRole('navigation', { name: 'Reportes' }))
    expect(pestanas.getByRole('link', { name: 'Ventas' })).toHaveAttribute('href', '/reportes?desde=2026-02-01&hasta=2026-02-28')
    expect(pestanas.getByRole('link', { name: 'Margen y productos' })).toHaveAttribute('aria-current', 'page')
    expect(ultima(llamadas, 'GET /reportes/margen')?.get('hasta')).toBe('2026-02-28')
  })

  it('sin ventas lo dice, y con filtros deja quitarlos', async () => {
    const llamadas = entrar('/reportes/margen?marca=Marca+Dos', 'admin', {
      'GET /reportes/margen': (_, consulta) => [200, consulta.get('marca') ? NADA : MARGEN],
      'GET /reportes/margen/productos': (_, consulta) => [200, lista(consulta.get('marca') ? [] : FILAS)],
    })

    expect(await screen.findByText('No hay ventas con esos filtros.')).toBeInTheDocument()
    await pulsar('Quitar filtros')

    expect(await fila('Filtro de aceite')).toBeInTheDocument()
    expect(ultima(llamadas, 'GET /reportes/margen')?.get('marca')).toBeNull()
  })

  it('si no carga, lo dice y deja reintentar', async () => {
    let veces = 0
    entrar('/reportes/margen', 'admin', { 'GET /reportes/margen': () => (veces++ ? [200, MARGEN] : [500, { message: 'x' }]) })

    expect(await screen.findByText('El servidor tuvo un problema.', { exact: false })).toBeInTheDocument()
    await pulsar('Reintentar')

    expect(await region(/^Margen del/)).toBeInTheDocument()
  })

  it('el vendedor no llega', async () => {
    const llamadas = entrar('/reportes/margen', 'vendedor')

    await screen.findByRole('heading', { name: /Hola/ })
    expect(enviados(llamadas, 'GET /reportes/margen')).toHaveLength(0)
  })
})
