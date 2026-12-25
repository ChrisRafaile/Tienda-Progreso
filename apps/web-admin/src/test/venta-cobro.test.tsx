import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { escribir, pulsar, repuesto } from '@/test/repuestos'
import { BUJIA, buscador, cifra, cobros, leer, mostrador, vendida } from '@/test/venta'

const EFECTIVO = 'Recibe en efectivo (S/)'

/** El mostrador con una bujía de S/ 12.35 ya leída. */
async function conBujia(extra: Parameters<typeof mostrador>[2] = { 'POST /ventas': () => vendida('7.70', '12.30') }) {
  const montado = mostrador('vendedor', undefined, extra)
  await leer('PRG-BUJ-001')
  await screen.findByLabelText('Cantidad de Bujía de iridio')

  return montado
}

describe('cobrar', () => {
  afterEach(() => void vi.restoreAllMocks())

  it('en efectivo redondea a favor del cliente y dice el vuelto', async () => {
    const { llamadas } = await conBujia()

    escribir(EFECTIVO, '20')
    expect(cifra('Redondeo a favor')).toBe('−S/ 0.05')
    expect(cifra('A pagar')).toBe('S/ 12.30')
    expect(cifra('Vuelto')).toBe('S/ 7.70')
    await pulsar('Cobrar S/ 12.30')

    expect(await screen.findByText('Venta n.° 12 cobrada: S/ 12.30')).toBeTruthy()
    expect(screen.getByText('Vuelto S/ 7.70')).toBeTruthy()
    expect(cobros(llamadas)[0]?.cuerpo).toEqual({
      lineas: [{ repuesto_id: 7, cantidad: '1', precio_unitario: '12.35', descuento: '0' }],
      pagos: [{ medio: 'efectivo', monto: '20' }],
    })
    expect(cobros(llamadas)[0]?.clave_envio).toBeTruthy()
    expect(screen.queryByLabelText('Cantidad de Bujía de iridio')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(buscador()))
  })

  it('reparte entre varios medios y completa el resto de una pulsación', async () => {
    const { llamadas } = await conBujia()

    escribir('Yape (S/)', '10')
    expect(cifra('Falta')).toBe('S/ 2.35')
    await pulsar('Poner el resto en Efectivo')
    expect(screen.getByLabelText<HTMLInputElement>(EFECTIVO).value).toBe('2.30')
    await pulsar('Cobrar S/ 12.30')

    await screen.findByText(/Venta n\.° 12/)
    expect(cobros(llamadas)[0]?.cuerpo).toMatchObject({
      pagos: [
        { medio: 'efectivo', monto: '2.30' },
        { medio: 'yape', monto: '10' },
      ],
    })
  })

  it('no envía nada si el pago no cuadra', async () => {
    const { llamadas } = await conBujia()

    await pulsar('Cobrar S/ 12.35')
    expect(screen.getByRole('alert').textContent).toContain('Falta S/ 12.35')
    escribir('Tarjeta (S/)', '13')
    await pulsar('Cobrar S/ 12.35')
    expect(screen.getByRole('alert').textContent).toContain('supera el total')
    escribir('Tarjeta (S/)', '')
    escribir(EFECTIVO, '20,05')
    await pulsar(/^Cobrar/)
    expect(screen.getByRole('alert').textContent).toContain('múltiplos de S/ 0.10')

    expect(cobros(llamadas)).toHaveLength(0)
  })

  it('dice qué pide la boleta o factura cuando la API la rechaza', async () => {
    const mensaje = 'Una boleta de más de S/ 700 lleva los datos del comprador.'
    await conBujia({ 'POST /ventas': () => [422, { message: mensaje, errors: { cliente_id: [mensaje] } }] })

    escribir('Yape (S/)', '12.35')
    await pulsar(/^Cobrar/)

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain(mensaje))
  })

  it('el Enter del lector no cobra: avanza hasta el botón', async () => {
    const { llamadas } = await conBujia()
    const efectivo = screen.getByLabelText(EFECTIVO)
    efectivo.focus()
    fireEvent.change(efectivo, { target: { value: '20' } })

    fireEvent.keyDown(efectivo, { key: 'Enter' })
    expect(document.activeElement).toBe(screen.getByLabelText('Yape (S/)'))
    for (const medio of ['Yape', 'Plin', 'Tarjeta', 'Depósito']) fireEvent.keyDown(screen.getByLabelText(`${medio} (S/)`), { key: 'Enter' })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cobrar S/ 12.30' }))
    expect(cobros(llamadas)).toHaveLength(0)
  })

  it('Enter con el buscador vacío lleva a cobrar', async () => {
    // En un navegador, seleccionar el texto de un campo le da el foco; jsdom no lo hace.
    vi.spyOn(HTMLInputElement.prototype, 'select').mockImplementation(function (this: HTMLInputElement) {
      this.focus()
    })
    await conBujia()

    await leer('')

    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(EFECTIVO)))
  })

  it('si se corta la conexión, reintentar usa la misma clave', async () => {
    let fallos = 1
    const { llamadas } = await conBujia({
      'POST /ventas': () => {
        if (fallos-- > 0) throw new TypeError('Failed to fetch')

        return vendida('7.70', '12.30')
      },
    })
    escribir(EFECTIVO, '20')

    await pulsar('Cobrar S/ 12.30')
    expect((await screen.findByRole('alert')).textContent).toContain('no se duplicará')
    await pulsar('Cobrar S/ 12.30')

    await screen.findByText(/Venta n\.° 12/)
    const [primero, segundo] = cobros(llamadas)
    expect(segundo?.clave_envio).toBe(primero?.clave_envio)
  })

  it('cada venta nueva lleva su propia clave', async () => {
    const { llamadas } = await conBujia()
    escribir(EFECTIVO, '20')
    await pulsar('Cobrar S/ 12.30')
    await screen.findByText(/Venta n\.° 12/)

    await leer('PRG-BUJ-001')
    await screen.findByLabelText('Cantidad de Bujía de iridio')
    expect(screen.queryByText(/Venta n\.° 12/)).toBeNull()
    escribir(EFECTIVO, '20')
    await pulsar('Cobrar S/ 12.30')

    await waitFor(() => expect(cobros(llamadas)).toHaveLength(2))
    const [una, otra] = cobros(llamadas)
    expect(otra?.clave_envio).not.toBe(una?.clave_envio)
  })

  it('si el precio cambió, lo actualiza y pide revisar antes de cobrar', async () => {
    const mensaje = 'Bujía de iridio ahora cuesta S/ 15.00: revisa antes de cobrar.'
    let rechazos = 1
    const { llamadas, hay } = await conBujia({
      'POST /ventas': () =>
        rechazos-- > 0 ? [422, { message: mensaje, errors: { 'lineas.0.precio_unitario': [mensaje] } }] : vendida('5.00', '15.00'),
    })
    hay[0] = repuesto({ ...BUJIA, precio_venta: '15.00' })
    escribir(EFECTIVO, '20')

    await pulsar('Cobrar S/ 12.30')
    expect(await screen.findByText(mensaje)).toBeTruthy()
    await waitFor(() => expect(cifra('Total')).toBe('S/ 15.00'))
    expect(screen.queryByText(/cobrada/)).toBeNull()
    await pulsar('Cobrar S/ 15.00')

    await screen.findByText(/Venta n\.° 12/)
    expect(cobros(llamadas)[1]?.cuerpo).toMatchObject({ lineas: [{ precio_unitario: '15.00' }] })
  })
})
