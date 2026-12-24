import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { catalogo, escribir, pulsar, repuesto } from '@/test/repuestos'
import { abrir, type servidor } from '@/test/servidor'

const ENVIO = 'POST /repuestos/7/ajustes'
const envios = (llamadas: ReturnType<typeof servidor>) => llamadas.filter((l) => l.clave === ENVIO)

async function abrirFormulario(rutas: Parameters<typeof servidor>[0] = {}) {
  const llamadas = catalogo('admin', [repuesto()], rutas)
  abrir('/catalogo/7')
  await pulsar('Ajustar stock')

  return llamadas
}

function llenar(sentido = 'salida', unidades = '1,5', motivo = 'Se rompió en el anaquel') {
  escribir('Qué pasó', sentido)
  escribir('Cantidad', unidades)
  escribir('Motivo', motivo)
}

describe('ajuste de stock en la ficha', () => {
  it.each(['almacenero', 'vendedor', 'contador'] as const)('no se ofrece al %s', async (rol) => {
    catalogo(rol)
    abrir('/catalogo/7')

    expect(await screen.findByRole('heading', { name: 'Bujía de iridio' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajustar stock' })).not.toBeInTheDocument()
  })

  it('se ofrece también en un repuesto dado de baja', async () => {
    catalogo('admin', [repuesto({ activo: false })])
    abrir('/catalogo/7')

    expect(await screen.findByRole('button', { name: 'Ajustar stock' })).toBeInTheDocument()
  })

  it('muestra cómo queda, envía con clave, avisa y actualiza la ficha', async () => {
    let stock = '4.000'
    const llamadas = await abrirFormulario({
      'GET /repuestos/7': () => [200, { repuesto: repuesto({ stock_actual: stock }) }],
      [ENVIO]: () => {
        stock = '2.500'
        return [201, { stock_actual: stock }]
      },
    })

    expect(screen.getByLabelText('Qué pasó')).toHaveFocus()
    expect(screen.getByLabelText('Qué pasó')).toHaveValue('')
    llenar()
    expect(screen.getByText('Stock: 4 → 2.5')).toBeInTheDocument()
    await pulsar('Guardar ajuste')

    expect(await screen.findByText('Ajuste guardado. Stock: 2.5.')).toBeInTheDocument()
    expect(await screen.findByText('2.5')).toBeInTheDocument()
    expect(screen.queryByLabelText('Qué pasó')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajustar stock' })).toHaveFocus()
    expect(envios(llamadas)[0]?.cuerpo).toEqual({ sentido: 'salida', cantidad: '1.5', motivo: 'Se rompió en el anaquel' })
    expect(envios(llamadas)[0]?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
  })

  it('avisa antes de guardar si la salida no alcanza y muestra el error de la API', async () => {
    await abrirFormulario({ [ENVIO]: () => [422, { message: '…', errors: { cantidad: ['No alcanza: en el sistema hay 4.'] } }] })

    llenar('salida', '9')
    expect(screen.getByText('No alcanza: hay 4.')).toBeInTheDocument()
    await pulsar('Guardar ajuste')

    expect(await screen.findByText('No alcanza: en el sistema hay 4.')).toBeInTheDocument()
    expect(screen.queryByText('No alcanza: hay 4.')).not.toBeInTheDocument()
    // El foco salta después de pintar el error.
    await waitFor(() => expect(screen.getByLabelText('Cantidad')).toHaveFocus())
  })

  it('el Enter del lector no guarda', async () => {
    const llamadas = await abrirFormulario()

    fireEvent.keyDown(screen.getByLabelText('Cantidad'), { key: 'Enter' })
    expect(screen.getByLabelText('Motivo')).toHaveFocus()
    fireEvent.keyDown(screen.getByLabelText('Motivo'), { key: 'Enter' })
    expect(screen.getByRole('button', { name: 'Guardar ajuste' })).toHaveFocus()
    expect(envios(llamadas)).toHaveLength(0)
  })

  it('al cancelar el foco vuelve al botón', async () => {
    await abrirFormulario()

    await pulsar('Cancelar')

    expect(screen.getByRole('button', { name: 'Ajustar stock' })).toHaveFocus()
  })
})
