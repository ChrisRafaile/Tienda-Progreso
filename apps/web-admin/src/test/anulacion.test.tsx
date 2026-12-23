import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { INGRESO, pagina, regularizar } from '@/test/ingresos'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir, type servidor } from '@/test/servidor'

const ANULACION = 'POST /ingresos-rapidos/12/anulacion'
const BOTON = 'Anular ingreso de Bujía de iridio (5)'

async function abrirAnulacion(rutas: Parameters<typeof servidor>[0] = {}) {
  const llamadas = regularizar('admin', { 'GET /ingresos-rapidos': () => [200, pagina([INGRESO])], ...rutas })
  abrir('/ingresos')
  await pulsar(BOTON)

  return llamadas
}

describe('anular un ingreso', () => {
  it('el almacenero ve la lista pero no puede anular', async () => {
    regularizar('almacenero', { 'GET /ingresos-rapidos': () => [200, pagina([INGRESO])] })
    abrir('/ingresos')

    expect(await screen.findByRole('link', { name: 'Bujía de iridio' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Anular/ })).not.toBeInTheDocument()
  })

  it('pide el motivo, envía con clave, avisa y lo saca de la lista', async () => {
    let pendientes = [INGRESO]
    const llamadas = await abrirAnulacion({
      'GET /ingresos-rapidos': () => [200, pagina(pendientes)],
      [ANULACION]: () => {
        pendientes = []
        return [201, { stock_actual: '4.000' }]
      },
    })

    expect(screen.getByLabelText('Motivo de la anulación')).toHaveFocus()
    expect(screen.getByText('Se descontarán 5 del stock.')).toBeInTheDocument()
    escribir('Motivo de la anulación', ' Escribí 5 en vez de 3 ')
    await pulsar('Anular ingreso')

    expect(await screen.findByText('Ingreso anulado. Se descontaron 5 del stock.')).toBeInTheDocument()
    expect(await screen.findByText('No hay ingresos por regularizar.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Por regularizar' })).toHaveFocus()
    const envio = llamadas.find((l) => l.clave === ANULACION)
    expect(envio?.cuerpo).toEqual({ motivo: 'Escribí 5 en vez de 3' })
    expect(envio?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
  })

  it('el Enter no anula: pasa al botón', async () => {
    const llamadas = await abrirAnulacion()

    expect(fireEvent.keyDown(screen.getByLabelText('Motivo de la anulación'), { key: 'Enter' })).toBe(false)
    expect(screen.getByRole('button', { name: 'Anular ingreso' })).toHaveFocus()
    expect(llamadas.some((l) => l.clave === ANULACION)).toBe(false)
  })

  it('muestra por qué no se puede; al cancelar relee la lista y devuelve el foco', async () => {
    const rechazo = 'No se puede anular: quedan 3 en stock y el ingreso fue de 5. Parte de esa mercadería ya salió.'
    const llamadas = await abrirAnulacion({ [ANULACION]: () => [422, { message: rechazo }] })

    escribir('Motivo de la anulación', 'Cantidad equivocada')
    await pulsar('Anular ingreso')
    expect(await screen.findByRole('alert')).toHaveTextContent(rechazo)
    await pulsar('Cancelar')

    expect(screen.queryByLabelText('Motivo de la anulación')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: BOTON })).toHaveFocus()
    await waitFor(() => expect(llamadas.filter((l) => l.clave === 'GET /ingresos-rapidos')).toHaveLength(2))
  })

  it('al anular el último de una página vuelve a la anterior', async () => {
    const llamadas = await abrirAnulacionEnPagina2()

    escribir('Motivo de la anulación', 'Cantidad equivocada')
    await pulsar('Anular ingreso')

    await waitFor(() => expect(llamadas.filter((l) => l.clave === 'GET /ingresos-rapidos').at(-1)?.consulta.get('pagina')).toBe('1'))
  })
})

async function abrirAnulacionEnPagina2() {
  const llamadas = regularizar('admin', {
    'GET /ingresos-rapidos': () => [200, { ...pagina([INGRESO]), total: 26, pagina: 2 }],
    [ANULACION]: () => [201, { stock_actual: '4.000' }],
  })
  abrir('/ingresos?pagina=2')
  await pulsar(BOTON)

  return llamadas
}
