import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Rol } from '@/features/acceso/tipos'
import type { Series } from '@/features/tienda/tipos'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir, persona, servidor } from '@/test/servidor'

// Emisor ficticio.
const DATOS = {
  ruc: '20000001016',
  razon_social: 'Repuestos de Ejemplo E.I.R.L.',
  nombre_comercial: 'Tienda de Ejemplo',
  direccion_fiscal: 'Av. de Ejemplo 101',
  ubigeo: '150101',
}

const VACIA = { serie: null, ultimo_numero: 0, usada: false }
const SIN_SERIES: Series = { factura: VACIA, boleta: VACIA, nc_factura: VACIA, nc_boleta: VACIA }
const CON_USADA: Series = { ...SIN_SERIES, boleta: { serie: 'B001', ultimo_numero: 26, usada: true } }

function tienda(rol: Rol = 'admin', extra: Parameters<typeof servidor>[0] = {}) {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /tienda': () => [200, { tienda: null, ambiente: 'beta' }],
    'GET /tienda/series': (_, consulta) => [200, { ambiente: consulta.get('ambiente') ?? 'beta', series: SIN_SERIES }],
    ...extra,
  })
}

type Llamadas = ReturnType<typeof tienda>
const enviado = (llamadas: Llamadas, clave: string) => llamadas.find((l) => l.clave === clave)?.cuerpo
const casillero = (nombre: string) => within(screen.getByRole('group', { name: nombre }))

describe('datos de la tienda', () => {
  it('avisa que faltan y los guarda', async () => {
    const llamadas = tienda('admin', { 'PUT /tienda': () => [200, { tienda: DATOS }] })
    abrir('/tienda')

    expect(await screen.findByText(/Aún no están cargados/)).toBeInTheDocument()
    for (const [etiqueta, valor] of [
      ['RUC', DATOS.ruc],
      ['Razón social', DATOS.razon_social],
      ['Nombre comercial', DATOS.nombre_comercial],
      ['Dirección fiscal', DATOS.direccion_fiscal],
      ['Ubigeo', DATOS.ubigeo],
    ] as const) {
      escribir(etiqueta, valor)
    }
    await pulsar('Guardar datos')

    await waitFor(() => expect(enviado(llamadas, 'PUT /tienda')).toEqual(DATOS))
    expect(await screen.findByText('Datos de la tienda guardados.')).toBeInTheDocument()
    expect(screen.queryByText(/Aún no están cargados/)).not.toBeInTheDocument()
  })

  it('solo el admin la tiene', async () => {
    const llamadas = tienda('vendedor')
    abrir('/tienda')

    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('link', { name: 'Tienda' })).not.toBeInTheDocument()
    expect(llamadas.map((l) => l.clave)).not.toContain('GET /tienda')
  })
})

describe('series', () => {
  it('propone las series habituales y guarda las cuatro', async () => {
    const llamadas = tienda('admin', { 'PUT /tienda/series': () => [200, { ambiente: 'beta', series: SIN_SERIES }] })
    abrir('/tienda')
    await screen.findByRole('group', { name: 'Factura' })

    expect(casillero('Factura').getByLabelText('Serie')).toHaveValue('F001')
    expect(casillero('Nota de crédito de boleta').getByLabelText('Serie')).toHaveValue('BC01')
    escribir('Ambiente', 'beta')
    await pulsar('Guardar series')

    await waitFor(() =>
      expect(enviado(llamadas, 'PUT /tienda/series')).toEqual({
        ambiente: 'beta',
        factura: { serie: 'F001', ultimo_numero: '0' },
        boleta: { serie: 'B001', ultimo_numero: '0' },
        nc_factura: { serie: 'FC01', ultimo_numero: '0' },
        nc_boleta: { serie: 'BC01', ultimo_numero: '0' },
      }),
    )
  })

  it('una serie con comprobantes no se edita ni se envía', async () => {
    const llamadas = tienda('admin', {
      'GET /tienda/series': () => [200, { ambiente: 'beta', series: CON_USADA }],
      'PUT /tienda/series': () => [200, { ambiente: 'beta', series: CON_USADA }],
    })
    abrir('/tienda')
    await screen.findByRole('group', { name: 'Boleta' })

    expect(casillero('Boleta').getByLabelText('Serie')).toBeDisabled()
    expect(casillero('Boleta').getByText(/Ya tiene comprobantes/)).toBeInTheDocument()
    await pulsar('Guardar series')

    await waitFor(() => expect(enviado(llamadas, 'PUT /tienda/series')).toBeDefined())
    expect(Object.keys(enviado(llamadas, 'PUT /tienda/series') as object)).toEqual(['ambiente', 'factura', 'nc_factura', 'nc_boleta'])
  })

  it('cambia de ambiente, advierte en el real y marca la serie rechazada', async () => {
    const llamadas = tienda('admin', {
      'PUT /tienda/series': () => [422, { message: 'x', errors: { 'boleta.serie': ['Son 4 letras o números y empieza con B.'] } }],
    })
    abrir('/tienda')
    await screen.findByRole('group', { name: 'Factura' })

    escribir('Ambiente', 'produccion')
    expect(await screen.findByText(/quedan fijos/)).toBeInTheDocument()
    await waitFor(() => expect(llamadas.filter((l) => l.clave === 'GET /tienda/series').at(-1)?.consulta.get('ambiente')).toBe('produccion'))
    await screen.findByRole('group', { name: 'Boleta' })
    await pulsar('Guardar series')

    await waitFor(() => expect(casillero('Boleta').getByLabelText('Serie')).toHaveAttribute('aria-invalid', 'true'))
    expect(enviado(llamadas, 'PUT /tienda/series')).toMatchObject({ ambiente: 'produccion' })
  })
})
