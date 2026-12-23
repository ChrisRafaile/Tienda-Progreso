import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { compra, ficha, LINEA, listado, sesion } from '@/test/compras'
import { INGRESO } from '@/test/ingresos'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

type Llamadas = ReturnType<typeof sesion>
const enviado = (llamadas: Llamadas, clave: string) => llamadas.filter((l) => l.clave === clave)

describe('lista de compras', () => {
  it('muestra documento, proveedor, fecha, total y estado', async () => {
    sesion('almacenero', {
      'GET /compras': () => [200, listado([compra(), compra({ id: 6, numero: '124', moneda: 'USD', estado: 'anulada' })])],
    })
    abrir('/compras')

    const fila = (await screen.findByRole('link', { name: 'Factura F001-123' })).closest('tr') as HTMLElement
    expect(fila).toHaveTextContent('Andina Repuestos')
    expect(fila).toHaveTextContent('22/12/2026')
    expect(fila).toHaveTextContent('S/ 147.50')
    expect(fila).toHaveTextContent('Borrador')
    const otra = screen.getByRole('link', { name: 'Factura F001-124' }).closest('tr') as HTMLElement
    expect(otra).toHaveTextContent('US$ 147.50')
    expect(otra).toHaveTextContent('Anulada')
  })

  it('filtra por estado y, sin compras, invita a registrar la primera', async () => {
    const llamadas = sesion('admin', { 'GET /compras': () => [200, listado([])] })
    abrir('/compras')

    expect(await screen.findByText('Todavía no hay compras.')).toBeInTheDocument()
    escribir('Estado', 'registrada')

    await waitFor(() => expect(enviado(llamadas, 'GET /compras').at(-1)?.consulta.get('estado')).toBe('registrada'))
    expect(screen.getByRole('link', { name: 'Nueva compra' })).toHaveAttribute('href', '/compras/nueva')
  })

  it('el vendedor no entra', async () => {
    sesion('vendedor', {})
    abrir('/compras')

    expect(await screen.findByRole('heading', { name: /Hola/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Compras' })).not.toBeInTheDocument()
  })
})

describe('ficha de una compra', () => {
  it('muestra líneas, totales y avisa de lo que no tiene precio o se vende a pérdida', async () => {
    const lineas = [
      { ...LINEA, alerta: 'margen_negativo' as const, costo_soles: '37.5000', precio_venta: '40.00' },
      { ...LINEA, id: 32, repuesto: { ...LINEA.repuesto, id: 8, nombre: 'Filtro de aceite' }, alerta: 'sin_precio' as const, precio_venta: '0.00' },
    ]
    sesion('admin', { 'GET /compras/5': () => [200, ficha({ lineas })] })
    abrir('/compras/5')

    const avisos = await screen.findByRole('region', { name: 'Revisa estos precios' })
    expect(avisos).toHaveTextContent('Bujía de iridio')
    expect(avisos).toHaveTextContent('Cuesta S/ 37.50 y se vende a S/ 40.00')
    expect(avisos).toHaveTextContent('Filtro de aceite')
    expect(avisos).toHaveTextContent('No tiene precio de venta')
    expect(within(avisos).getByRole('link', { name: 'Filtro de aceite' })).toHaveAttribute('href', '/catalogo/8')
    expect(screen.getByText('Margen negativo')).toBeInTheDocument()
    expect(screen.getByText('Sin precio')).toBeInTheDocument()
    expect(screen.getByText('S/ 22.50')).toBeInTheDocument()
    expect(screen.getByText('S/ 147.50')).toBeInTheDocument()
  })

  it('solo en una factura llama «sin IGV» a sus importes', async () => {
    sesion('admin', { 'GET /compras/5': () => [200, ficha({ tipo_documento: '03', igv: '0.00' })] })
    abrir('/compras/5')

    expect(await screen.findByRole('columnheader', { name: 'Costo' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: /sin IGV/ })).not.toBeInTheDocument()
  })

  it('solo en una factura dice cómo se digitaron los precios', async () => {
    sesion('admin', {
      'GET /compras/5': () => [200, ficha()],
      'GET /compras/6': () => [200, ficha({ id: 6, tipo_documento: '03', igv: '0.00', precios_con_igv: true })],
    })
    const factura = abrir('/compras/5')
    expect(await screen.findByText('Precios digitados')).toBeInTheDocument()
    factura.unmount()

    abrir('/compras/6')
    expect(await screen.findByRole('heading', { name: 'Boleta F001-123' })).toBeInTheDocument()
    expect(screen.queryByText('Precios digitados')).not.toBeInTheDocument()
  })

  it('pide decidir cada ingreso pendiente y registra con clave', async () => {
    const otro = { ...INGRESO, id: 13, cantidad: '2.000' }
    let registrada = false
    const llamadas = sesion('almacenero', {
      'GET /compras/5': () => [200, registrada ? ficha({ estado: 'registrada' }) : ficha({}, [INGRESO, otro])],
      'POST /compras/5/registro': (cuerpo) => {
        if ((cuerpo as { regularizar: number[] }).regularizar.length === 0) {
          return [422, { message: 'x', errors: { regularizar: ['Indica si esta compra los cubre.'] } }]
        }
        registrada = true
        return [200, ficha({ estado: 'registrada' })]
      },
    })
    abrir('/compras/5')

    await pulsar('Registrar compra')
    expect(await screen.findByRole('alert')).toHaveTextContent('Indica si esta compra los cubre.')
    const [primero, segundo] = screen.getAllByRole('group', { name: /Ingreso de Bujía de iridio/ })
    expect(within(primero!).getByRole('radio', { name: 'Esta compra lo cubre' })).not.toBeChecked()
    fireEvent.click(within(primero!).getByRole('radio', { name: 'Esta compra lo cubre' }))
    fireEvent.click(within(segundo!).getByRole('radio', { name: 'Sigue pendiente' }))
    await pulsar('Registrar compra')

    expect(await screen.findByText('Registrada')).toBeInTheDocument()
    const envio = enviado(llamadas, 'POST /compras/5/registro').at(-1)
    expect(envio?.cuerpo).toEqual({ regularizar: [12], dejar_pendientes: [13] })
    expect(envio?.clave_envio).toMatch(/^[0-9a-f]{32}$/)
    expect(screen.queryByRole('button', { name: 'Registrar compra' })).not.toBeInTheDocument()
  })

  it('el Enter del lector sobre una opción no registra', async () => {
    const llamadas = sesion('admin', { 'GET /compras/5': () => [200, ficha({}, [INGRESO])] })
    abrir('/compras/5')

    const opcion = await screen.findByRole('radio', { name: 'Esta compra lo cubre' })

    expect(fireEvent.keyDown(opcion, { key: 'Enter' })).toBe(false)
    expect(llamadas.some((l) => l.clave.startsWith('POST'))).toBe(false)
  })

  it('borra un borrador solo después de confirmar', async () => {
    const llamadas = sesion('almacenero', {
      'GET /compras/5': () => [200, ficha()],
      'DELETE /compras/5': () => [204],
      'GET /compras': () => [200, listado([])],
    })
    abrir('/compras/5')

    await pulsar('Borrar borrador')
    expect(enviado(llamadas, 'DELETE /compras/5')).toHaveLength(0)
    await pulsar('Borrar definitivamente')

    expect(await screen.findByText('Todavía no hay compras.')).toBeInTheDocument()
    expect(screen.getByText('Borrador F001-123 borrado.')).toBeInTheDocument()
  })

  it('solo el admin anula una compra registrada, con motivo', async () => {
    let anulada = false
    const llamadas = sesion('admin', {
      'GET /compras/5': () => [200, ficha({ estado: anulada ? 'anulada' : 'registrada' })],
      'POST /compras/5/anulacion': () => {
        anulada = true
        return [200, ficha({ estado: 'anulada' })]
      },
    })
    abrir('/compras/5')

    await pulsar('Anular compra')
    escribir('Motivo de la anulación', 'Factura equivocada')
    await pulsar('Confirmar anulación')

    expect(await screen.findByText('Anulada')).toBeInTheDocument()
    expect(enviado(llamadas, 'POST /compras/5/anulacion')[0]?.cuerpo).toEqual({ motivo: 'Factura equivocada' })
    expect(screen.queryByRole('button', { name: 'Anular compra' })).not.toBeInTheDocument()
  })

  it('el almacenero no ve cómo anular', async () => {
    sesion('almacenero', { 'GET /compras/5': () => [200, ficha({ estado: 'registrada' })] })
    abrir('/compras/5')

    expect(await screen.findByText('Registrada')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anular compra' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Corregir' })).not.toBeInTheDocument()
  })

  it('si no carga, lo dice y deja reintentar', async () => {
    sesion('admin', { 'GET /compras/5': () => [404, { message: 'x' }] })
    abrir('/compras/5')

    expect(await screen.findByRole('alert')).toHaveTextContent('Esa compra no existe.')
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })
})
