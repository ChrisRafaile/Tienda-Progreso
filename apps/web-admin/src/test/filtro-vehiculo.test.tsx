import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Vehiculo } from '@/features/catalogo/tipos'
import { catalogo, escribir, pagina, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const VEHICULOS: Vehiculo[] = [
  { id: 1, marca: 'Kia', modelo: 'Rio', motor: '1.4L', anio_desde: 2018, anio_hasta: null },
  { id: 2, marca: 'Toyota', modelo: 'Corolla', motor: '1.8L', anio_desde: 2010, anio_hasta: 2019 },
  { id: 3, marca: 'Toyota', modelo: 'Yaris', motor: '1.3L', anio_desde: 2014, anio_hasta: 2023 },
]
const vehiculos = { 'GET /vehiculos': () => [200, { vehiculos: VEHICULOS }] as [number, unknown] }

type Llamadas = ReturnType<typeof catalogo>
const ultima = (llamadas: Llamadas) => Object.fromEntries(llamadas.filter((l) => l.clave === 'GET /repuestos').at(-1)?.consulta ?? [])

const panel = () => screen.getByRole('search', { name: 'Filtrar por vehículo' })
const opciones = (etiqueta: string) => within(within(panel()).getByLabelText(etiqueta)).getAllByRole('option').map((o) => o.textContent)

async function abrirPanel() {
  await pulsar('Por vehículo')
  await screen.findByRole('search', { name: 'Filtrar por vehículo' })
}

describe('buscar repuestos por vehículo', () => {
  it('combina el vehículo con el texto', async () => {
    const llamadas = catalogo('vendedor', [repuesto()], vehiculos)
    abrir('/catalogo?q=bujia')
    await abrirPanel()
    expect(opciones('Marca del auto')).toEqual(['Cualquiera', 'Kia', 'Toyota'])

    escribir('Marca del auto', 'Toyota')
    expect(opciones('Modelo del auto')).toEqual(['Cualquiera', 'Corolla', 'Yaris'])
    escribir('Modelo del auto', 'Yaris')
    escribir('Año del auto', '2015')
    escribir('Motor', '1.3')

    await waitFor(() => expect(ultima(llamadas)).toEqual({ q: 'bujia', auto_marca: 'Toyota', auto_modelo: 'Yaris', anio: '2015', auto_motor: '1.3' }))
  })

  it('no busca con un año a medias y avisa si es imposible', async () => {
    const llamadas = catalogo('vendedor', [repuesto()], vehiculos)
    abrir('/catalogo?anio=abc')
    await screen.findByRole('link', { name: 'Bujía de iridio' })
    expect(ultima(llamadas)).toEqual({})
    await abrirPanel()

    escribir('Año del auto', '201')
    escribir('Motor', '1')
    await waitFor(() => expect(ultima(llamadas)).toEqual({ auto_motor: '1' }))
    expect(within(panel()).getByLabelText('Año del auto')).toHaveValue('201')

    escribir('Año del auto', '1200')
    expect(within(panel()).getByText('Escribe un año entre 1950 y 2100.')).toBeInTheDocument()
  })

  it('no pierde un cambio cuando otro campo aún estaba esperando', async () => {
    const llamadas = catalogo('vendedor', [repuesto()], vehiculos)
    abrir('/catalogo')
    await abrirPanel()

    escribir('Buscar repuesto', 'bujia')
    escribir('Marca del auto', 'Kia')

    await waitFor(() => expect(ultima(llamadas)).toEqual({ q: 'bujia', auto_marca: 'Kia' }))
  })

  it('el Enter del lector respeta el vehículo elegido', async () => {
    const llamadas = catalogo('vendedor', [repuesto()], { ...vehiculos, 'GET /repuestos': () => [200, pagina([])] })
    abrir('/catalogo?auto_marca=Toyota&anio=2015')
    await screen.findByRole('search', { name: 'Filtrar por vehículo' })

    escribir('Buscar repuesto', '90919-01253')
    fireEvent.submit(screen.getByLabelText('Buscar repuesto').closest('form') as HTMLFormElement)

    expect(await screen.findByText('Nada coincide con «90919-01253» para Toyota 2015.')).toBeInTheDocument()
    expect(llamadas.filter((l) => l.clave === 'GET /repuestos').every((l) => l.consulta.get('auto_marca') === 'Toyota')).toBe(true)
  })

  it('el vacío por vehículo deja quitarlo', async () => {
    const llamadas = catalogo('admin', [repuesto()], {
      ...vehiculos,
      'GET /repuestos': (_, consulta) => [200, pagina(consulta.has('auto_marca') ? [] : [repuesto()])],
    })
    abrir('/catalogo?auto_marca=Kia')
    expect(await screen.findByText('Ningún repuesto registrado para Kia.')).toBeInTheDocument()

    await pulsar('Quitar vehículo')

    expect(await screen.findByRole('link', { name: 'Bujía de iridio' })).toBeInTheDocument()
    expect(ultima(llamadas)).toEqual({})
    expect(screen.queryByRole('search', { name: 'Filtrar por vehículo' })).not.toBeInTheDocument()
  })

  it('dice si aún no hay vehículos y deja reintentar si falla', async () => {
    let caido = true
    catalogo('vendedor', [repuesto()], { 'GET /vehiculos': () => (caido ? [500, {}] : [200, { vehiculos: [] }]) })
    abrir('/catalogo')
    await pulsar('Por vehículo')

    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')
    caido = false
    await pulsar('Reintentar')

    expect(await screen.findByText(/Todavía no hay vehículos registrados/)).toBeInTheDocument()
  })
})
