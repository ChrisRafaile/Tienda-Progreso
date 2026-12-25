import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Caja } from '@/features/caja/tipos'
import { ABIERTA, CERRADA, conCaja, dato, EGRESO, enviados } from '@/test/caja'
import { escribir, pulsar } from '@/test/repuestos'
import { abrir } from '@/test/servidor'

describe('caja cerrada', () => {
  it('ofrece abrirla y manda el monto inicial una sola vez', async () => {
    let abierta: Caja | null = null
    const llamadas = conCaja(null, {
      'GET /cajas/actual': () => [200, { caja: abierta }],
      'POST /cajas': () => {
        abierta = ABIERTA
        return [201, { caja: ABIERTA }]
      },
    })
    abrir('/caja')
    await screen.findByText('La caja está cerrada.')

    escribir('Efectivo con el que abre (S/)', '100,50')
    await pulsar('Abrir caja')

    expect(await screen.findByRole('heading', { name: 'Caja abierta' })).toBeInTheDocument()
    const [envio] = enviados(llamadas, 'POST /cajas')
    expect(envio?.cuerpo).toEqual({ monto_inicial: '100.50' })
    expect(envio?.clave_envio).toBeTruthy()
  })

  it('el Enter del lector no la abre', async () => {
    const llamadas = conCaja(null)
    abrir('/caja')
    const monto = await screen.findByLabelText('Efectivo con el que abre (S/)')

    escribir('Efectivo con el que abre (S/)', '7501234567890')
    fireEvent.keyDown(monto, { key: 'Enter' })

    expect(screen.getByRole('button', { name: 'Abrir caja' })).toHaveFocus()
    expect(enviados(llamadas, 'POST /cajas')).toHaveLength(0)
  })
})

describe('caja abierta', () => {
  it('resume lo que hay sin decir cuánto efectivo debería haber', async () => {
    conCaja(ABIERTA)
    abrir('/caja')

    await screen.findByRole('heading', { name: 'Caja abierta' })
    expect(screen.getByText(/Abrió Rosa Quispe el 09\/03\/2026/)).toBeInTheDocument()
    expect(dato('Efectivo inicial')).toHaveTextContent('S/ 100.00')
    expect(dato('Ingresos')).toHaveTextContent('S/ 20.00')
    expect(dato('Egresos')).toHaveTextContent('S/ 12.30')
    expect(dato('Yape')).toHaveTextContent('S/ 40.00')
    expect(dato('Tarjeta')).toHaveTextContent('S/ 35.50')
    expect(screen.queryByText(/esperado|debería haber/i)).not.toBeInTheDocument()
    const fila = (await screen.findByText('Pasaje del motorizado')).closest('tr')
    expect(fila).toHaveTextContent('Egreso')
    expect(fila).toHaveTextContent('−S/ 12.30')
  })

  it('anota un movimiento, vuelve a leer la caja y repite la misma clave si se corta la red', async () => {
    let intentos = 0
    const llamadas = conCaja(ABIERTA, {
      'POST /cajas/3/movimientos': () => {
        if (intentos++ === 0) throw new TypeError('Failed to fetch')
        return [201, { movimiento: EGRESO }]
      },
    })
    abrir('/caja')
    await pulsar('Anotar movimiento')
    escribir('Qué es', 'egreso')
    escribir('Monto (S/)', '5')
    escribir('Motivo', 'Bolsas para el mostrador')

    await pulsar('Guardar movimiento')
    expect(await screen.findByRole('alert')).toHaveTextContent('no se duplicará')
    await pulsar('Guardar movimiento')

    await screen.findByRole('button', { name: 'Anotar movimiento' })
    const [primero, segundo] = enviados(llamadas, 'POST /cajas/3/movimientos')
    expect(primero?.cuerpo).toEqual({ tipo: 'egreso', monto: '5', motivo: 'Bolsas para el mostrador' })
    expect(segundo?.clave_envio).toBe(primero?.clave_envio)
    await waitFor(() => expect(enviados(llamadas, 'GET /cajas/actual')).toHaveLength(2))
    await waitFor(() => expect(enviados(llamadas, 'GET /cajas/3/movimientos')).toHaveLength(2))
  })

  it('cierra en dos pasos: primero se cuenta, luego se confirma y recién ahí sale el arqueo', async () => {
    const llamadas = conCaja(ABIERTA, {
      'POST /cajas/3/cierre': () => [200, { caja: CERRADA }],
      'GET /cajas/3': () => [200, { caja: CERRADA }],
    })
    abrir('/caja')
    await pulsar('Cerrar caja')

    escribir('Efectivo contado (S/)', '180')
    await pulsar('Revisar cierre')

    expect(screen.getByText(/Vas a cerrar con S\/ 180.00 contados/)).toBeInTheDocument()
    expect(enviados(llamadas, 'POST /cajas/3/cierre')).toHaveLength(0)
    await pulsar('Sí, cerrar la caja')

    expect(await screen.findByRole('heading', { name: 'Arqueo' })).toBeInTheDocument()
    const [envio] = enviados(llamadas, 'POST /cajas/3/cierre')
    expect(envio?.cuerpo).toEqual({ monto_contado: '180', observacion: '' })
    expect(envio?.clave_envio).toBeTruthy()
    expect(screen.getByText('Falta S/ 5.50')).toBeInTheDocument()
    expect(dato('Debía haber')).toHaveTextContent('S/ 185.50')
  })

  it('el Enter del lector no llega a cerrar, y «Corregir» vuelve al conteo', async () => {
    const llamadas = conCaja(ABIERTA)
    abrir('/caja')
    await pulsar('Cerrar caja')
    escribir('Efectivo contado (S/)', '180')

    fireEvent.keyDown(screen.getByLabelText('Efectivo contado (S/)'), { key: 'Enter' })
    fireEvent.keyDown(screen.getByLabelText('Observación (opcional)'), { key: 'Enter' })
    expect(screen.getByRole('button', { name: 'Revisar cierre' })).toHaveFocus()

    await pulsar('Revisar cierre')
    expect(screen.getByRole('button', { name: 'Sí, cerrar la caja' })).not.toHaveFocus()
    await pulsar('Corregir')

    expect(screen.getByLabelText('Efectivo contado (S/)')).toHaveValue('180')
    expect(enviados(llamadas, 'POST /cajas/3/cierre')).toHaveLength(0)
  })

  it('no deja revisar el cierre sin un monto válido', async () => {
    conCaja(ABIERTA)
    abrir('/caja')
    await pulsar('Cerrar caja')

    escribir('Efectivo contado (S/)', 'abc')
    await pulsar('Revisar cierre')

    expect(screen.getByText('Escribe el efectivo que contaste.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sí, cerrar la caja' })).not.toBeInTheDocument()
  })
})

describe('quién usa la caja', () => {
  it.each(['almacenero', 'contador'] as const)('el %s no la ve ni la pide', async (rol) => {
    const llamadas = conCaja(ABIERTA, {}, rol)
    abrir('/caja')

    await screen.findByRole('heading', { name: 'Hola, Rosa Quispe' })
    expect(screen.queryByRole('link', { name: /^Caja/ })).not.toBeInTheDocument()
    expect(enviados(llamadas, 'GET /cajas/actual')).toHaveLength(0)
  })
})
