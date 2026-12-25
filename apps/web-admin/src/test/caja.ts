import { screen } from '@testing-library/react'
import type { Rol } from '@/features/acceso/tipos'
import type { Caja, MovimientoCaja } from '@/features/caja/tipos'
import { persona, servidor } from '@/test/servidor'

export const ABIERTA: Caja = {
  id: 3,
  abierta_en: '2026-03-10T04:30:00+00:00',
  abierta_por: 'Rosa Quispe',
  cerrada_en: null,
  cerrada_por: null,
  monto_inicial: '100.00',
  monto_esperado: null,
  monto_contado: null,
  diferencia: null,
  observacion: null,
  ingresos: '20.00',
  egresos: '12.30',
  ventas_efectivo: null,
  otros_medios: { yape: '40.00', plin: '0.00', tarjeta: '35.50', deposito: '0.00' },
  devuelto_otros: { yape: '0.00', plin: '0.00', tarjeta: '0.00', deposito: '0.00' },
}
export const CERRADA: Caja = {
  ...ABIERTA,
  cerrada_en: '2026-03-10T23:00:00+00:00',
  cerrada_por: 'Luis Ramos',
  monto_esperado: '185.50',
  monto_contado: '180.00',
  diferencia: '-5.50',
  ventas_efectivo: '77.80',
  observacion: 'Faltó sencillo',
}
export const EGRESO: MovimientoCaja = {
  id: 9,
  fecha: '2026-03-10T15:00:00+00:00',
  tipo: 'egreso',
  monto: '12.30',
  motivo: 'Pasaje del motorizado',
  usuario: 'Rosa Quispe',
}

export const paginado = <T,>(clave: string, filas: T[], total = filas.length) => ({ [clave]: filas, total, pagina: 1, por_pagina: 25 })
type Rutas = Parameters<typeof servidor>[0]

/** Sesión con ese rol y la caja dada como la abierta ahora. */
export function conCaja(caja: Caja | null, extra: Rutas = {}, rol: Rol = 'vendedor') {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /cajas/actual': () => [200, { caja }],
    'GET /cajas/3/movimientos': () => [200, paginado('movimientos', [EGRESO])],
    ...extra,
  })
}

export const enviados = (llamadas: ReturnType<typeof servidor>, clave: string) => llamadas.filter((l) => l.clave === clave)
export const dato = (nombre: string) => screen.getByText(nombre, { selector: 'dt' }).parentElement

