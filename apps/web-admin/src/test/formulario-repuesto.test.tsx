import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { catalogo, escribir, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const enviado = (llamadas: ReturnType<typeof catalogo>, metodo: 'POST' | 'PATCH') =>
  llamadas.find((l) => l.clave.startsWith(metodo))?.cuerpo

async function llenarBasico() {
  await screen.findByRole('heading', { name: 'Nuevo repuesto' })
  escribir('SKU', 'prg-buj-001')
  escribir('Nombre', 'Bujía de iridio')
  escribir('Marca', 'NGK')
}

describe('alta de repuesto', () => {
  it('el admin crea con precio y código, y llega a la ficha', async () => {
    const llamadas = catalogo('admin', [repuesto()], { 'POST /repuestos': () => [201, { repuesto: repuesto() }] })
    abrir('/catalogo/nuevo')
    await llenarBasico()

    escribir('Precio de venta (S/)', '45,50')
    await pulsar('Añadir código')
    escribir('Tipo de código 1', 'barras')
    escribir('Código 1', '7750000000035')
    await pulsar('Crear repuesto')

    expect(await screen.findByText('Repuesto «PRG-BUJ-001» creado.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Bujía de iridio' })).toBeInTheDocument()
    expect(enviado(llamadas, 'POST')).toEqual({
      sku: 'prg-buj-001',
      nombre: 'Bujía de iridio',
      marca: 'NGK',
      categoria: null,
      unidad_medida: 'NIU',
      ubicacion: null,
      descripcion: null,
      stock_minimo: '0',
      precio_venta: '45.50',
      codigos: [{ tipo: 'barras', codigo: '7750000000035' }],
    })
  })

  it('el almacenero no puede poner precio y se le avisa que queda sin precio', async () => {
    const llamadas = catalogo('almacenero', [], {
      'POST /repuestos': () => [201, { repuesto: repuesto({ precio_venta: '0.00' }) }],
      'GET /repuestos/7': () => [200, { repuesto: repuesto({ precio_venta: '0.00' }) }],
    })
    abrir('/catalogo/nuevo')
    await llenarBasico()

    expect(screen.getByLabelText('Precio de venta (S/)')).toBeDisabled()
    await pulsar('Crear repuesto')

    expect(await screen.findByText(/Quedó sin precio/)).toBeInTheDocument()
    expect(enviado(llamadas, 'POST')).not.toHaveProperty('precio_venta')
  })

  it('muestra cada error junto a su campo y no pierde lo escrito', async () => {
    catalogo('admin', [], {
      'POST /repuestos': () => [
        422,
        { errors: { sku: ['Ese SKU ya existe.'], 'codigos.0.codigo': ['Ese código está repetido.'] } },
      ],
    })
    abrir('/catalogo/nuevo')
    await llenarBasico()
    await pulsar('Añadir código')
    escribir('Código 1', 'AB-1')

    await pulsar('Crear repuesto')

    expect(await screen.findByText('Ese SKU ya existe.')).toBeInTheDocument()
    expect(screen.getByLabelText('SKU')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Código 1')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Nombre')).toHaveValue('Bujía de iridio')
  })

  it('el Enter del lector en un código no envía el formulario', async () => {
    catalogo('admin')
    abrir('/catalogo/nuevo')
    await llenarBasico()
    await pulsar('Añadir código')

    const sinCancelar = fireEvent.keyDown(screen.getByLabelText('Código 1'), { key: 'Enter' })

    expect(sinCancelar).toBe(false)
  })

  it('quita la fila de código elegida', async () => {
    catalogo('admin')
    abrir('/catalogo/nuevo')
    await llenarBasico()
    await pulsar('Añadir código')
    escribir('Código 1', 'UNO')
    await pulsar('Añadir código')
    escribir('Código 2', 'DOS')

    await pulsar('Quitar código 1')

    expect(screen.getByLabelText('Código 1')).toHaveValue('DOS')
    expect(screen.queryByLabelText('Código 2')).not.toBeInTheDocument()
  })
})

describe('edición de repuesto', () => {
  const guardado = (cambios = {}) => ({ 'PATCH /repuestos/7': () => [200, { repuesto: repuesto(cambios) }] as [number, unknown] })

  it('envía solo lo que cambió', async () => {
    const llamadas = catalogo('almacenero', [repuesto()], guardado())
    abrir('/catalogo/7/editar')
    await screen.findByRole('heading', { name: 'Editar repuesto' })

    escribir('Anaquel', 'B-09')
    await pulsar('Guardar cambios')

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
    expect(enviado(llamadas, 'PATCH')).toEqual({ ubicacion: 'B-09' })
  })

  it('da de baja y cambia los códigos', async () => {
    const llamadas = catalogo('admin', [repuesto()], guardado({ activo: false }))
    abrir('/catalogo/7/editar')
    await screen.findByRole('heading', { name: 'Editar repuesto' })

    fireEvent.click(screen.getByLabelText('Activo en el catálogo'))
    await pulsar('Quitar código 1')
    await pulsar('Guardar cambios')

    await screen.findByText('Cambios guardados.')
    expect(enviado(llamadas, 'PATCH')).toEqual({ activo: false, codigos: [] })
  })

  it('si el admin borra el precio, queda sin precio', async () => {
    const llamadas = catalogo('admin', [repuesto()], guardado({ precio_venta: '0.00' }))
    abrir('/catalogo/7/editar')
    await screen.findByRole('heading', { name: 'Editar repuesto' })

    escribir('Precio de venta (S/)', '')
    await pulsar('Guardar cambios')

    await screen.findByText(/Quedó sin precio/)
    expect(enviado(llamadas, 'PATCH')).toEqual({ precio_venta: '0' })
  })

  it('sin cambios no llama a la API y vuelve a la ficha', async () => {
    const llamadas = catalogo('admin')
    abrir('/catalogo/7/editar')
    await screen.findByRole('heading', { name: 'Editar repuesto' })

    await pulsar('Guardar cambios')

    expect(await screen.findByRole('heading', { name: 'Bujía de iridio' })).toBeInTheDocument()
    expect(llamadas.some((l) => l.clave.startsWith('PATCH'))).toBe(false)
  })
})
