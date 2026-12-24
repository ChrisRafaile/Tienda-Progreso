import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Compatibilidad } from '@/features/catalogo/tipos'
import { catalogo, escribir, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const yaris: Compatibilidad = { vehiculo_id: 3, marca: 'Toyota', modelo: 'Yaris', motor: '1.3L', anio_desde: 2014, anio_hasta: 2023, nota: 'Solo sedán' }
const rio: Compatibilidad = { vehiculo_id: 4, marca: 'Kia', modelo: 'Rio', motor: '', anio_desde: 2018, anio_hasta: null, nota: null }

const RUTA = '/repuestos/7/compatibilidades'
const con = (lista: Compatibilidad[]) => ({ [`GET ${RUTA}`]: () => [200, { compatibilidades: lista }] as [number, unknown] })

const seccion = () => screen.findByRole('region', { name: 'Vehículos compatibles' })
const fila = async (texto: string) => (await within(await seccion()).findByText(texto)).closest('li') as HTMLElement

async function llenar(campos: Record<string, string>) {
  await pulsar('Añadir vehículo')
  for (const [etiqueta, valor] of Object.entries(campos)) escribir(etiqueta, valor)
}

const DATOS = { 'Marca del vehículo': 'Toyota', Modelo: 'Yaris', 'Año desde': '2014' }

describe('vehículos compatibles en la ficha', () => {
  it('muestra marca, modelo, motor, años y nota; al vendedor no le deja cambiar nada', async () => {
    catalogo('vendedor', [repuesto()], con([rio, yaris]))
    abrir('/catalogo/7')

    const primero = await fila('Toyota Yaris')
    expect(primero).toHaveTextContent('1.3L')
    expect(primero).toHaveTextContent('2014–2023')
    expect(primero).toHaveTextContent('Solo sedán')
    const segundo = await fila('Kia Rio')
    expect(segundo).toHaveTextContent('Cualquier motor')
    expect(segundo).toHaveTextContent('2018 en adelante')
    expect(within(await seccion()).queryByRole('button')).not.toBeInTheDocument()
  })

  it('enseña esqueleto, error con reintento y vacío', async () => {
    let caido = true
    catalogo('vendedor', [repuesto()], {
      [`GET ${RUTA}`]: () => (caido ? [500, {}] : [200, { compatibilidades: [] }]),
    })
    abrir('/catalogo/7')

    expect(await screen.findByLabelText('Cargando vehículos')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')
    caido = false
    await pulsar('Reintentar')

    expect(await screen.findByText('Sin vehículos registrados.')).toBeInTheDocument()
  })

  it('agrega un vehículo, avisa y deja el formulario listo para otro', async () => {
    let lista: Compatibilidad[] = []
    const llamadas = catalogo('almacenero', [repuesto()], {
      [`GET ${RUTA}`]: () => [200, { compatibilidades: lista }],
      [`POST ${RUTA}`]: () => ((lista = [yaris]), [204]),
    })
    abrir('/catalogo/7')
    await llenar(DATOS)
    expect(screen.getByLabelText('Marca del vehículo')).toHaveFocus()

    await pulsar('Agregar')

    expect(await screen.findByText('Vehículo agregado.')).toBeInTheDocument()
    expect(await fila('Toyota Yaris')).toBeInTheDocument()
    expect(llamadas.find((l) => l.clave === `POST ${RUTA}`)?.cuerpo).toEqual({
      marca: 'Toyota',
      modelo: 'Yaris',
      motor: null,
      anio_desde: '2014',
      anio_hasta: null,
      nota: null,
    })
    expect(screen.getByLabelText('Marca del vehículo')).toHaveValue('')
    expect(screen.getByLabelText('Marca del vehículo')).toHaveFocus()
  })

  it('señala el campo que rechaza la API sin borrar lo escrito', async () => {
    catalogo('admin', [repuesto()], {
      [`POST ${RUTA}`]: () => [422, { errors: { anio_hasta: ['El año final no puede ser menor que el inicial.'] } }],
    })
    abrir('/catalogo/7')
    await llenar({ ...DATOS, 'Año hasta': '2010' })

    await pulsar('Agregar')

    expect(await screen.findByText('El año final no puede ser menor que el inicial.')).toBeInTheDocument()
    expect(screen.getByLabelText('Año hasta')).toHaveAttribute('aria-invalid', 'true')
    await waitFor(() => expect(screen.getByLabelText('Año hasta')).toHaveFocus())
    expect(screen.getByLabelText('Modelo')).toHaveValue('Yaris')
  })

  it('dice si el vehículo ya estaba', async () => {
    catalogo('admin', [repuesto()], {
      [`POST ${RUTA}`]: () => [422, { errors: { vehiculo: ['Ese vehículo ya está en la lista.'] } }],
    })
    abrir('/catalogo/7')
    await llenar(DATOS)

    await pulsar('Agregar')

    expect(await within(await seccion()).findByRole('alert')).toHaveTextContent('Ese vehículo ya está en la lista.')
  })

  it('quita un vehículo, avisa y conserva el foco en la sección', async () => {
    let lista = [yaris]
    const llamadas = catalogo('almacenero', [repuesto()], {
      [`GET ${RUTA}`]: () => [200, { compatibilidades: lista }],
      [`DELETE ${RUTA}/3`]: () => ((lista = []), [204]),
    })
    abrir('/catalogo/7')

    await pulsar('Quitar Toyota Yaris 1.3L 2014–2023')

    expect(await screen.findByText('Vehículo quitado.')).toBeInTheDocument()
    expect(await screen.findByText('Sin vehículos registrados.')).toBeInTheDocument()
    expect(llamadas.some((l) => l.clave === `DELETE ${RUTA}/3`)).toBe(true)
    expect(screen.getByRole('heading', { name: 'Vehículos compatibles' })).toHaveFocus()
  })
})
