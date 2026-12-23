import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Repuesto } from '@/features/catalogo/tipos'
import { catalogo, escribir, pagina, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const sinStock = repuesto({ stock_actual: '0.000' })
const conStock = repuesto({ id: 8, sku: 'PRG-BUJ-002', nombre: 'Bujía de platino', stock_actual: '3.000' })
const agotado = repuesto({ id: 9, sku: 'PRG-BUJ-003', nombre: 'Bujía de níquel', stock_actual: '0.000' })

const equivalentes = (lista: Repuesto[]) => ({
  'GET /repuestos/7/equivalencias': () => [200, { equivalentes: lista }] as [number, unknown],
})

const seccion = () => screen.findByRole('region', { name: 'Equivalencias' })
const fila = async (nombre: string) => (await screen.findByRole('link', { name: nombre })).closest('li') as HTMLElement

async function buscarSustituto(texto: string) {
  await pulsar('Añadir equivalente')
  escribir('Buscar sustituto para enlazar', texto)
}

describe('equivalencias en la ficha', () => {
  it('dice qué sustituto tiene stock, y al vendedor no le deja cambiar nada', async () => {
    catalogo('vendedor', [sinStock], equivalentes([conStock, agotado]))
    abrir('/catalogo/7')

    expect(await fila('Bujía de platino')).toHaveTextContent('Con stock: 3')
    expect(await fila('Bujía de níquel')).toHaveTextContent('Sin stock')
    expect(screen.getByText('Este repuesto no tiene stock. Sustitutos con stock: 1.')).toBeInTheDocument()
    expect(within(await seccion()).queryByRole('button')).not.toBeInTheDocument()
  })

  it('no anuncia sustitutos si el repuesto tiene stock o el otro está de baja', async () => {
    catalogo('vendedor', [sinStock], equivalentes([{ ...conStock, activo: false }]))
    abrir('/catalogo/7')

    expect(await fila('Bujía de platino')).toHaveTextContent('De baja')
    expect(screen.queryByText(/Sustitutos con stock/)).not.toBeInTheDocument()
  })

  it('enseña esqueleto, vacío y error con reintento', async () => {
    let caido = true
    catalogo('vendedor', [sinStock], {
      'GET /repuestos/7/equivalencias': () => (caido ? [500, {}] : [200, { equivalentes: [] }]),
    })
    abrir('/catalogo/7')

    expect(await screen.findByLabelText('Cargando equivalencias')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')
    caido = false
    await pulsar('Reintentar')

    expect(await screen.findByText('Sin equivalencias registradas.')).toBeInTheDocument()
  })
})

describe('enlazar y quitar', () => {
  const buscar = { 'GET /repuestos': () => [200, pagina([sinStock, conStock, agotado])] as [number, unknown] }

  it('enlaza el elegido, avisa y actualiza la lista', async () => {
    let enlazados: Repuesto[] = []
    const llamadas = catalogo('almacenero', [sinStock], {
      ...buscar,
      'GET /repuestos/7/equivalencias': () => [200, { equivalentes: enlazados }],
      'POST /repuestos/7/equivalencias': () => ((enlazados = [conStock]), [204]),
    })
    abrir('/catalogo/7')
    await buscarSustituto('bujia')

    await pulsar('Enlazar Bujía de platino')

    expect(await screen.findByText('Equivalencia añadida.')).toBeInTheDocument()
    expect(await fila('Bujía de platino')).toHaveTextContent('Con stock: 3')
    expect(llamadas.find((l) => l.clave === 'POST /repuestos/7/equivalencias')?.cuerpo).toEqual({ repuesto_id: 8 })
    expect(screen.getByLabelText('Buscar sustituto para enlazar')).toHaveFocus()
  })

  it('no ofrece enlazarse a sí mismo ni repetir un enlace', async () => {
    catalogo('admin', [sinStock], { ...buscar, ...equivalentes([conStock]) })
    abrir('/catalogo/7')
    await screen.findByRole('link', { name: 'Bujía de platino' })
    await buscarSustituto('bujia')

    expect(await screen.findByRole('button', { name: 'Enlazar Bujía de níquel' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enlazar Bujía de iridio' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enlazar Bujía de platino' })).not.toBeInTheDocument()
    expect(screen.getByText('Ya enlazado')).toBeInTheDocument()
  })

  it('el Enter del lector no enlaza: hay que bajar al botón para confirmar', async () => {
    const llamadas = catalogo('admin', [sinStock], {
      'GET /repuestos': () => [200, pagina([agotado])],
    })
    abrir('/catalogo/7')
    await buscarSustituto('PRG-BUJ-003')

    fireEvent.submit(screen.getByRole('search', { name: 'Buscar sustituto' }))
    const enlazar = await screen.findByRole('button', { name: 'Enlazar Bujía de níquel' })

    const campo = screen.getByLabelText('Buscar sustituto para enlazar')
    expect(campo).toHaveFocus()
    fireEvent.keyDown(campo, { key: 'ArrowDown' })
    expect(enlazar).toHaveFocus()
    expect(llamadas.some((l) => l.clave.startsWith('POST'))).toBe(false)
  })

  it('si nada coincide, lo dice', async () => {
    catalogo('admin', [sinStock], { 'GET /repuestos': () => [200, pagina([])] })
    abrir('/catalogo/7')
    await buscarSustituto('zzz')

    expect(await screen.findByText('Nada coincide con «zzz».')).toBeInTheDocument()
  })

  it('si la API rechaza el enlace, lo avisa', async () => {
    catalogo('admin', [sinStock], {
      ...buscar,
      'POST /repuestos/7/equivalencias': () => [422, { errors: { repuesto_id: ['Esos dos repuestos ya están enlazados.'] } }],
    })
    abrir('/catalogo/7')
    await buscarSustituto('bujia')

    await pulsar('Enlazar Bujía de platino')

    expect(await screen.findByText('Esos dos repuestos ya están enlazados.')).toBeInTheDocument()
  })

  it('quita un enlace y avisa', async () => {
    let enlazados = [conStock]
    const llamadas = catalogo('almacenero', [sinStock], {
      'GET /repuestos/7/equivalencias': () => [200, { equivalentes: enlazados }],
      'DELETE /repuestos/7/equivalencias/8': () => ((enlazados = []), [204]),
    })
    abrir('/catalogo/7')

    await pulsar('Quitar equivalencia con Bujía de platino')

    expect(await screen.findByText('Equivalencia quitada.')).toBeInTheDocument()
    expect(await screen.findByText('Sin equivalencias registradas.')).toBeInTheDocument()
    expect(llamadas.some((l) => l.clave === 'DELETE /repuestos/7/equivalencias/8')).toBe(true)
  })
})
