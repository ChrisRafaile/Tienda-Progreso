import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Rol } from '@/features/acceso/tipos'
import { hoyEnLima } from '@/shared/fecha'
import { guardarArchivo } from '@/shared/guardarArchivo'
import { enviados } from '@/test/caja'
import { pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

vi.mock('@/shared/guardarArchivo', () => ({ guardarArchivo: vi.fn() }))

const CIFRAS = { ventas: 3, total: '60.00', devoluciones: '10.00', neto: '50.00' }
const NADA = { ventas: 0, total: '0.00', devoluciones: '0.00', neto: '0.00' }
const medio = (nombre: string, cobrado: string, devuelto: string, neto: string) => ({ medio: nombre, cobrado, devuelto, neto })

const RESUMEN = {
  desde: '2026-03-01',
  hasta: '2026-03-15',
  hoy: { ventas: 1, total: '30.00', devoluciones: '10.00', neto: '20.00' },
  periodo: CIFRAS,
  por_medio: [
    medio('efectivo', '40.00', '0.00', '40.00'),
    medio('yape', '20.00', '10.00', '10.00'),
    medio('plin', '0.00', '0.00', '0.00'),
    medio('tarjeta', '0.00', '0.00', '0.00'),
    medio('deposito', '0.00', '0.00', '0.00'),
  ],
  por_vendedor: [
    { vendedor_id: 3, nombre: 'Vera Vendedora', ventas: 2, total: '50.00', devoluciones: '10.00', neto: '40.00' },
    { vendedor_id: 1, nombre: 'Rosa Quispe', ventas: 1, total: '10.00', devoluciones: '0.00', neto: '10.00' },
  ],
}
const VACIO = { ...RESUMEN, hoy: NADA, periodo: NADA, por_vendedor: [] }
const DIAS = [
  { fecha: '2026-03-15', ventas: 1, total: '30.00', devoluciones: '10.00', neto: '20.00' },
  { fecha: '2026-03-14', ...NADA },
  { fecha: '2026-03-13', ventas: 2, total: '40.00', devoluciones: '0.00', neto: '40.00' },
  { fecha: '2026-03-12', ventas: 0, total: '0.00', devoluciones: '5.00', neto: '-5.00' },
]
const porDia = (total = DIAS.length, pagina = 1) => ({ dias: DIAS, total, pagina, por_pagina: 31 })

type Rutas = Parameters<typeof servidor>[0]

function entrar(ruta = '/reportes', rol: Rol = 'admin', extra: Rutas = {}) {
  localStorage.setItem('progreso.token', '1|abc')
  const llamadas = servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /reportes/ventas': () => [200, RESUMEN],
    'GET /reportes/ventas/por-dia': () => [200, porDia()],
    ...extra,
  })
  abrir(ruta)

  return llamadas
}

const fila = async (fecha: string) => (await screen.findByText(fecha, { selector: 'td span' })).closest('tr') as HTMLElement
const region = (nombre: string) => screen.findByRole('region', { name: nombre })
const anchos = (seccion: HTMLElement) => [...seccion.querySelectorAll<HTMLElement>('[data-barra]')].map((b) => b.style.width)

describe('pantalla de reportes', () => {
  it('muestra el periodo con sus cifras', async () => {
    entrar('/reportes', 'contador')

    const periodo = await region('Del 01/03/2026 al 15/03/2026')
    expect(periodo).toHaveTextContent('Vendido neto')
    expect(periodo).toHaveTextContent('S/ 50.00')
    expect(periodo).toHaveTextContent('Ventas3')
    expect(periodo).toHaveTextContent('S/ 60.00')
    expect(periodo).toHaveTextContent('S/ 10.00')
  })

  it('reparte por medio de pago y por vendedor, con una barra a escala de cada monto', async () => {
    entrar()

    const medios = await region('Por medio de pago')
    expect(medios).toHaveTextContent('Efectivo')
    expect(medios).toHaveTextContent('Depósito')
    expect(medios).toHaveTextContent('Devuelto S/ 10.00')
    expect(anchos(medios)).toEqual(['100%', '25%', '0%', '0%', '0%'])
    const vendedores = await region('Por vendedor')
    expect(vendedores).toHaveTextContent('Vera Vendedora')
    expect(vendedores).toHaveTextContent('2 ventas')
    expect(anchos(vendedores)).toEqual(['100%', '25%'])
  })

  it('pone un renglón por día, también sin ventas, y un saldo negativo no dibuja barra', async () => {
    entrar()

    expect(await fila('15/03/2026')).toHaveTextContent('S/ 20.00')
    expect(await fila('14/03/2026')).toHaveTextContent('S/ 0.00')
    expect(await fila('12/03/2026')).toHaveTextContent('S/ -5.00')
    expect(anchos(await region('Por día'))).toEqual(['50%', '0%', '100%', '0%'])
  })

  it('filtra por fechas en el servidor y vuelve a la primera página', async () => {
    const llamadas = entrar('/reportes?page=2')
    await fila('15/03/2026')

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-02-01' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-02-28' } })

    await waitFor(() => expect(enviados(llamadas, 'GET /reportes/ventas/por-dia').at(-1)?.consulta.get('hasta')).toBe('2026-02-28'))
    const ultima = enviados(llamadas, 'GET /reportes/ventas/por-dia').at(-1)?.consulta
    expect([ultima?.get('desde'), ultima?.get('page')]).toEqual(['2026-02-01', '1'])
    expect(enviados(llamadas, 'GET /reportes/ventas').at(-1)?.consulta.get('desde')).toBe('2026-02-01')
  })

  it('pasa de página la tabla diaria sin volver a pedir el resumen', async () => {
    const llamadas = entrar('/reportes', 'admin', {
      'GET /reportes/ventas/por-dia': (_, consulta) => [200, porDia(70, Number(consulta.get('page')))],
    })
    await fila('15/03/2026')
    expect(screen.getByText('Las barras comparan los días de esta página.')).toBeInTheDocument()

    await pulsar('Siguiente')

    await waitFor(() => expect(enviados(llamadas, 'GET /reportes/ventas/por-dia').at(-1)?.consulta.get('page')).toBe('2'))
    expect(enviados(llamadas, 'GET /reportes/ventas')).toHaveLength(1)
  })

  it('no pide más de un año: lo dice y deja volver a este mes', async () => {
    const llamadas = entrar('/reportes?desde=2025-01-01&hasta=2026-03-15')

    expect(await screen.findByText('El rango es de un año como máximo.')).toBeInTheDocument()
    expect(enviados(llamadas, 'GET /reportes/ventas')).toHaveLength(0)
    await pulsar('Ver este mes')

    expect(await fila('15/03/2026')).toBeInTheDocument()
  })

  it('sin ventas en el periodo lo dice', async () => {
    entrar('/reportes?desde=2026-01-01&hasta=2026-01-31', 'admin', { 'GET /reportes/ventas': () => [200, VACIO] })

    expect(await screen.findByText('No hay ventas en ese periodo.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Por día' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Ver este mes' })).toBeInTheDocument()
  })

  it('si no carga, lo dice y deja reintentar', async () => {
    let veces = 0
    entrar('/reportes', 'admin', { 'GET /reportes/ventas': () => (veces++ ? [200, RESUMEN] : [500, { message: 'x' }]) })

    expect(await screen.findByText('El servidor tuvo un problema.', { exact: false })).toBeInTheDocument()
    await pulsar('Reintentar')

    expect(await region('Por medio de pago')).toBeInTheDocument()
  })
})

describe('descargar las ventas en CSV', () => {
  beforeEach(() => vi.mocked(guardarArchivo).mockClear())

  it('baja el archivo del periodo que se está viendo y avisa que no es el registro de SUNAT', async () => {
    const llamadas = entrar('/reportes', 'contador', { 'GET /reportes/ventas/csv': () => [200, 'Fecha,Hora'] })
    await region('Del 01/03/2026 al 15/03/2026')
    expect(screen.getByText('CSV de apoyo para Excel: no reemplaza el registro de ventas oficial de SUNAT.')).toBeInTheDocument()

    await pulsar('Descargar CSV')

    await waitFor(() => expect(guardarArchivo).toHaveBeenCalledWith(expect.anything(), 'ventas-2026-03-01-a-2026-03-15.csv'))
    const [pedido] = enviados(llamadas, 'GET /reportes/ventas/csv')
    expect([pedido?.consulta.get('desde'), pedido?.consulta.get('hasta')]).toEqual(['2026-03-01', '2026-03-15'])
  })

  it('si la descarga falla, lo dice y no guarda nada', async () => {
    entrar('/reportes', 'admin', { 'GET /reportes/ventas/csv': () => [500, { message: 'x' }] })
    await region('Del 01/03/2026 al 15/03/2026')

    await pulsar('Descargar CSV')

    expect(await screen.findByText('El servidor tuvo un problema.', { exact: false })).toBeInTheDocument()
    expect(guardarArchivo).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Descargar CSV' })).toBeEnabled()
  })
})

describe('reportes en Inicio y en el menú', () => {
  it('las ventas de hoy, con el enlace a los reportes', async () => {
    const llamadas = entrar('/', 'contador')

    const hoy = await region('Ventas de hoy')
    await waitFor(() => expect(hoy).toHaveTextContent('S/ 20.00'))
    expect(hoy).toHaveTextContent('1 venta')
    expect(hoy).toHaveTextContent('Devuelto S/ 10.00')
    expect(within(hoy).getByRole('link', { name: 'Ver reportes' })).toHaveAttribute('href', '/reportes')
    const pedido = enviados(llamadas, 'GET /reportes/ventas')[0]
    expect([pedido?.consulta.get('desde'), pedido?.consulta.get('hasta')]).toEqual([hoyEnLima(), hoyEnLima()])
  })

  it('el vendedor no tiene reportes ni ventas de hoy', async () => {
    const llamadas = entrar('/reportes', 'vendedor')

    await screen.findByRole('heading', { name: /Hola/ })
    expect(screen.queryByRole('link', { name: /Reportes/ })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Ventas de hoy' })).toBeNull()
    expect(enviados(llamadas, 'GET /reportes/ventas')).toHaveLength(0)
  })
})
