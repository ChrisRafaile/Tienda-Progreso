import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Rol } from '@/features/acceso/tipos'
import { imprimirHtml } from '@/features/venta/imprimirHtml'
import { guardarArchivo } from '@/shared/guardarArchivo'
import { enviados, paginado } from '@/test/caja'
import { pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

vi.mock('@/features/venta/imprimirHtml', () => ({ imprimirHtml: vi.fn() }))
vi.mock('@/shared/guardarArchivo', () => ({ guardarArchivo: vi.fn() }))

const BOLETA = {
  id: 1,
  tipo: '03',
  serie: 'B001',
  numero: 1,
  total: '52.35',
  estado_sunat: 'aceptado',
  venta_id: 12,
  fecha: '2026-03-10T04:30:00+00:00',
  cliente: 'CLIENTES VARIOS',
  documento: null,
  codigo: '0',
  detalle: 'La Boleta numero B001-1, ha sido aceptada',
  modifica: null,
  venta_anulada: false,
  tiene_xml: true,
  tiene_cdr: true,
  archivo: '20000001016-03-B001-1',
}
const RECHAZADA = {
  ...BOLETA,
  id: 2,
  tipo: '01',
  serie: 'F001',
  estado_sunat: 'rechazado',
  cliente: 'Transportes de Ejemplo S.A.C.',
  documento: '20000002021',
  codigo: '2335',
  detalle: 'El documento electrónico ha sido alterado',
  archivo: '20000001016-01-F001-1',
}
const NOTA = { ...BOLETA, id: 3, tipo: '07', serie: 'BC01', estado_sunat: 'pendiente', modifica: 'B001-1', venta_anulada: true, tiene_cdr: false, codigo: null, detalle: null }
const SIN_REPAROS = { pendientes: 0, pendiente_desde: null, rechazados: 0 }

type Rutas = Parameters<typeof servidor>[0]

function entrar(ruta = '/comprobantes', rol: Rol = 'admin', extra: Rutas = {}) {
  localStorage.setItem('progreso.token', '1|abc')
  const llamadas = servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /comprobantes': () => [200, paginado('comprobantes', [NOTA, RECHAZADA, BOLETA])],
    'GET /comprobantes/resumen': () => [200, SIN_REPAROS],
    ...extra,
  })
  abrir(ruta)

  return llamadas
}

const fila = async (numero: string) => (await screen.findByText(numero, { selector: 'td span' })).closest('tr') as HTMLElement

beforeEach(() => vi.clearAllMocks())

describe('lista de comprobantes', () => {
  it('dice qué es cada uno, a quién y cómo va ante SUNAT', async () => {
    entrar()

    const rechazada = await fila('F001-1')
    expect(rechazada).toHaveTextContent('Factura')
    expect(rechazada).toHaveTextContent('Transportes de Ejemplo S.A.C.')
    expect(rechazada).toHaveTextContent('20000002021')
    expect(rechazada).toHaveTextContent('Rechazado')
    expect(rechazada).toHaveTextContent('2335 · El documento electrónico ha sido alterado')
    const nota = await fila('BC01-1')
    expect(nota).toHaveTextContent('Nota de crédito')
    expect(nota).toHaveTextContent('Modifica B001-1')
    expect(nota).toHaveTextContent('Por enviar')
    expect(nota).toHaveTextContent('Venta anulada')
    const boleta = await fila('B001-1')
    expect(boleta).toHaveTextContent('Aceptado')
    expect(boleta).not.toHaveTextContent('ha sido aceptada')
    expect(within(boleta).getByRole('link', { name: 'Venta n.° 12' })).toHaveAttribute('href', '/ventas/12')
  })

  it('el contador no entra a las ventas, así que no se le ofrece el enlace', async () => {
    entrar('/comprobantes', 'contador')

    const boleta = await fila('B001-1')
    expect(within(boleta).queryByRole('link')).toBeNull()
  })

  it('filtra en el servidor', async () => {
    const llamadas = entrar('/comprobantes?page=2')
    await fila('B001-1')

    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: '01' } })
    fireEvent.change(screen.getByLabelText('Estado ante SUNAT'), { target: { value: 'rechazado' } })
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar comprobante' }), { target: { value: 'F001-1' } })

    await waitFor(() => expect(enviados(llamadas, 'GET /comprobantes').at(-1)?.consulta.get('q')).toBe('F001-1'))
    const ultima = enviados(llamadas, 'GET /comprobantes').at(-1)?.consulta
    expect([ultima?.get('tipo'), ultima?.get('estado'), ultima?.get('page')]).toEqual(['01', 'rechazado', '1'])
  })

  it('descarga el XML y la constancia con el nombre de SUNAT', async () => {
    const llamadas = entrar('/comprobantes', 'contador', {
      'GET /comprobantes/1/xml': () => [200, '<Invoice/>'],
      'GET /comprobantes/1/cdr': () => [200, 'PK'],
    })
    await pulsar('XML de B001-1')
    await waitFor(() => expect(guardarArchivo).toHaveBeenLastCalledWith(expect.anything(), '20000001016-03-B001-1.xml'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'CDR de B001-1' })).toBeEnabled())
    await pulsar('CDR de B001-1')

    await waitFor(() => expect(guardarArchivo).toHaveBeenLastCalledWith(expect.anything(), 'R-20000001016-03-B001-1.zip'))
    expect(enviados(llamadas, 'GET /comprobantes/1/cdr')).toHaveLength(1)
  })

  it('imprime y baja el PDF de 80 mm', async () => {
    entrar('/comprobantes', 'admin', {
      'GET /comprobantes/1/ticket': () => [200, { html: '<p>Boleta</p>' }],
      'GET /comprobantes/1/ticket.pdf': () => [200, '%PDF'],
    })
    await pulsar('Imprimir B001-1')
    await waitFor(() => expect(imprimirHtml).toHaveBeenCalledWith('<p>Boleta</p>'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'PDF de B001-1' })).toBeEnabled())
    await pulsar('PDF de B001-1')

    await waitFor(() => expect(guardarArchivo).toHaveBeenCalledWith(expect.anything(), '20000001016-03-B001-1.pdf'))
  })

  it('no ofrece lo que no hay: rechazado no se imprime y sin respuesta no hay CDR', async () => {
    entrar()
    await fila('F001-1')

    expect(screen.queryByRole('button', { name: 'Imprimir F001-1' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'PDF de F001-1' })).toBeNull()
    expect(screen.getByRole('button', { name: 'XML de F001-1' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'CDR de BC01-1' })).toBeNull()
  })

  it('si la descarga falla, lo dice en su fila', async () => {
    entrar('/comprobantes', 'admin', { 'GET /comprobantes/1/xml': () => [502, { message: 'x' }] })
    await pulsar('XML de B001-1')

    expect(await within(await fila('B001-1')).findByRole('alert')).toHaveTextContent('El servidor tuvo un problema.')
    expect(guardarArchivo).not.toHaveBeenCalled()
  })

  it('avisa arriba de lo que falta ante SUNAT', async () => {
    entrar('/comprobantes', 'admin', {
      'GET /comprobantes/resumen': () => [200, { pendientes: 2, pendiente_desde: '2026-03-09T15:00:00+00:00', rechazados: 1 }],
    })

    const aviso = await screen.findByRole('region', { name: 'Ante SUNAT' })
    expect(aviso).toHaveTextContent('1 comprobante rechazado por SUNAT')
    expect(aviso).toHaveTextContent('2 comprobantes por enviar; el más antiguo, del 09/03/2026')
    expect(within(aviso).getByRole('link', { name: 'Ver rechazados' })).toHaveAttribute('href', '/comprobantes?estado=rechazado')
    expect(within(aviso).getByRole('link', { name: 'Ver pendientes' })).toHaveAttribute('href', '/comprobantes?estado=pendiente')
  })

  it('sin nada pendiente no avisa', async () => {
    entrar()
    await fila('B001-1')

    expect(screen.queryByRole('region', { name: 'Ante SUNAT' })).toBeNull()
  })

  it('vacío, con o sin filtros', async () => {
    entrar('/comprobantes?estado=rechazado', 'admin', { 'GET /comprobantes': () => [200, paginado('comprobantes', [])] })

    expect(await screen.findByText('Ningún comprobante coincide.')).toBeInTheDocument()
    await pulsar('Quitar filtros')

    expect(await screen.findByText('Todavía no hay comprobantes.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir a vender' })).toHaveAttribute('href', '/vender')
  })

  it('si la lista no carga, lo dice y deja reintentar', async () => {
    let veces = 0
    entrar('/comprobantes', 'admin', {
      'GET /comprobantes': () => (veces++ ? [200, paginado('comprobantes', [BOLETA])] : [500, { message: 'x' }]),
    })

    expect(await screen.findByText('El servidor tuvo un problema.', { exact: false })).toBeInTheDocument()
    await pulsar('Reintentar')

    expect(await fila('B001-1')).toHaveTextContent('Aceptado')
  })
})

describe('comprobantes en Inicio y en el menú', () => {
  it('el contador ve en Inicio cómo va el envío', async () => {
    entrar('/', 'contador')

    expect(await screen.findByText('Todo está enviado y sin rechazos.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Comprobantes/ }).length).toBeGreaterThan(0)
  })

  it('el vendedor no tiene lista ni resumen', async () => {
    const llamadas = entrar('/comprobantes', 'vendedor')

    await screen.findByRole('heading', { name: /Hola/ })
    expect(screen.queryByRole('link', { name: /Comprobantes/ })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Ante SUNAT' })).toBeNull()
    expect(enviados(llamadas, 'GET /comprobantes/resumen')).toHaveLength(0)
  })
})
