import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { catalogo, escribir, pagina, pulsar, repuesto } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

const filtro = repuesto({ id: 8, sku: 'PRG-FLT-001', nombre: 'Filtro de aceite', precio_venta: '0.00' })

const buscador = () => screen.findByRole('searchbox', { name: 'Buscar repuesto' })
const enviarBusqueda = () => fireEvent.submit(screen.getByRole('search'))
const fila = async (texto: string) => (await screen.findByText(texto)).closest('tr') as HTMLElement

describe('lista del catálogo', () => {
  it('muestra SKU, anaquel, stock y precio, y marca los que no tienen precio', async () => {
    catalogo('vendedor', [repuesto(), filtro])
    abrir('/catalogo')

    const conPrecio = await fila('PRG-BUJ-001')
    expect(conPrecio).toHaveTextContent('Bujía de iridio')
    expect(conPrecio).toHaveTextContent('A-03')
    expect(conPrecio).toHaveTextContent('S/ 1,250.00')
    expect(within(conPrecio).getByRole('cell', { name: '4' })).toBeInTheDocument()
    expect(await fila('PRG-FLT-001')).toHaveTextContent('Sin precio')
  })

  it('enseña un esqueleto mientras carga', async () => {
    catalogo('vendedor')
    abrir('/catalogo')

    expect(await screen.findByLabelText('Cargando repuestos')).toHaveAttribute('aria-busy', 'true')
  })

  it('busca lo que se escribe, sin pulsar nada', async () => {
    const llamadas = catalogo('vendedor', [repuesto()], {
      'GET /repuestos': (_, consulta) => [200, pagina(consulta.get('q') === 'filtro' ? [filtro] : [repuesto()])],
    })
    abrir('/catalogo')
    await buscador()

    escribir('Buscar repuesto', 'filtro')

    expect(await screen.findByText('PRG-FLT-001')).toBeInTheDocument()
    expect(llamadas.filter((l) => l.consulta.get('q') === 'filtro')).toHaveLength(1)
  })

  it('con el lector: código y Enter abren la ficha si hay un solo resultado', async () => {
    catalogo('vendedor')
    abrir('/catalogo')
    await buscador()

    escribir('Buscar repuesto', '7750000000035')
    enviarBusqueda()

    expect(await screen.findByRole('heading', { name: 'Bujía de iridio' })).toBeInTheDocument()
  })

  it('el lector también funciona desde la ficha de otro repuesto', async () => {
    catalogo('vendedor', [repuesto(), filtro], {
      'GET /repuestos': (_, consulta) => [200, pagina(consulta.get('q') === 'PRG-FLT-001' ? [filtro] : [])],
    })
    abrir('/catalogo/7')
    await screen.findByRole('heading', { name: 'Bujía de iridio' })

    escribir('Buscar repuesto', 'PRG-FLT-001')
    enviarBusqueda()

    expect(await screen.findByRole('heading', { name: 'Filtro de aceite' })).toBeInTheDocument()
  })

  it('con varios resultados, Enter deja la lista', async () => {
    catalogo('vendedor', [repuesto(), filtro])
    abrir('/catalogo/7')
    await screen.findByRole('heading', { name: 'Bujía de iridio' })

    escribir('Buscar repuesto', 'prg')
    enviarBusqueda()

    expect(await screen.findByText('PRG-FLT-001')).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('prg')
  })

  it('se recorre con las flechas y Escape limpia', async () => {
    catalogo('vendedor', [repuesto(), filtro])
    abrir('/catalogo?q=prg')
    await screen.findByText('PRG-BUJ-001')
    const campo = await buscador()

    fireEvent.keyDown(campo, { key: 'ArrowDown' })
    expect(screen.getByRole('link', { name: 'Bujía de iridio' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(screen.getByRole('link', { name: 'Filtro de aceite' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(campo).toHaveFocus()

    fireEvent.keyDown(campo, { key: 'Escape' })
    expect(campo).toHaveValue('')
  })

  it('si nada coincide, lo dice y deja limpiar o crear', async () => {
    catalogo('almacenero', [], {
      'GET /repuestos': (_, consulta) => [200, pagina(consulta.get('q') ? [] : [repuesto()])],
    })
    abrir('/catalogo?q=zzz')

    expect(await screen.findByText('Nada coincide con «zzz».')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Nuevo repuesto' }).length).toBeGreaterThan(0)
    await pulsar('Limpiar búsqueda')

    expect(await screen.findByText('PRG-BUJ-001')).toBeInTheDocument()
  })

  it('un catálogo vacío no ofrece crear a quien solo consulta', async () => {
    catalogo('vendedor', [])
    abrir('/catalogo')

    expect(await screen.findByText('El catálogo está vacío.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Nuevo repuesto' })).not.toBeInTheDocument()
  })

  it('si falla, lo dice y deja reintentar', async () => {
    let caido = true
    catalogo('vendedor', [repuesto()], {
      'GET /repuestos': () => (caido ? [500, {}] : [200, pagina([repuesto()])]),
    })
    abrir('/catalogo')
    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tuvo un problema')

    caido = false
    await pulsar('Reintentar')

    expect(await screen.findByText('PRG-BUJ-001')).toBeInTheDocument()
  })

  it('puede incluir los dados de baja', async () => {
    const llamadas = catalogo('almacenero', [repuesto()], {
      'GET /repuestos': (_, consulta) => [200, pagina(consulta.has('inactivos') ? [repuesto({ activo: false })] : [repuesto()])],
    })
    abrir('/catalogo')
    await screen.findByText('PRG-BUJ-001')

    fireEvent.click(screen.getByLabelText('Incluir dados de baja'))

    expect(await screen.findByText('De baja')).toBeInTheDocument()
    expect(llamadas.at(-1)?.consulta.get('inactivos')).toBe('1')
  })

  it('pasa de página', async () => {
    const llamadas = catalogo('vendedor', [repuesto()], {
      'GET /repuestos': (_, consulta) => [200, pagina([repuesto()], { total: 27, pagina: Number(consulta.get('pagina') ?? 1) })],
    })
    abrir('/catalogo')
    expect(await screen.findByText('1–25 de 27')).toBeInTheDocument()

    await pulsar('Siguiente')

    expect(await screen.findByText('26–27 de 27')).toBeInTheDocument()
    expect(llamadas.at(-1)?.consulta.get('pagina')).toBe('2')
  })
})

describe('ficha', () => {
  it('muestra los datos, los códigos y el costo a quien puede verlo', async () => {
    catalogo('contador')
    abrir('/catalogo/7')

    expect(await screen.findByRole('heading', { name: 'Bujía de iridio' })).toBeInTheDocument()
    for (const texto of ['PRG-BUJ-001', 'NGK', 'Encendido', 'A-03', '90919-01253', 'S/ 1,250.00', 'Costo promedio', 'S/ 18.35']) {
      expect(screen.getByText(texto)).toBeInTheDocument()
    }
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
  })

  it('al vendedor no le muestra el costo ni le deja editar', async () => {
    const sinCosto = repuesto()
    delete sinCosto.costo_promedio
    catalogo('vendedor', [sinCosto])
    abrir('/catalogo/7')

    await screen.findByRole('heading', { name: 'Bujía de iridio' })
    expect(screen.queryByText('Costo promedio')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
  })

  it('marca el repuesto sin precio y dado de baja', async () => {
    catalogo('almacenero', [repuesto({ precio_venta: '0.00', activo: false })])
    abrir('/catalogo/7')

    expect(await screen.findByText('Sin precio')).toBeInTheDocument()
    expect(screen.getByText('De baja')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Editar' })).toBeInTheDocument()
  })

  it('dice en español que el repuesto no existe', async () => {
    catalogo('vendedor', [], { 'GET /repuestos/99': () => [404, { message: 'No query results for model' }] })
    abrir('/catalogo/99')

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese repuesto no existe.')
  })

  it('quien solo consulta no llega al formulario por la dirección', async () => {
    catalogo('vendedor')
    abrir('/catalogo/nuevo')

    await waitFor(() => expect(screen.getByRole('searchbox')).toBeInTheDocument())
    expect(screen.queryByLabelText('SKU')).not.toBeInTheDocument()
  })
})
