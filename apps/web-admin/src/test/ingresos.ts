import type { Ingreso } from '@/features/compras/tipos'
import { persona, servidor } from '@/test/servidor'

export const INGRESO: Ingreso = {
  id: 12,
  // 04:30 en UTC todavía es la noche anterior en Lima.
  fecha: '2026-12-23T04:30:00.000000Z',
  cantidad: '5.000',
  motivo: 'Llegó hoy, falta la factura',
  usuario: 'Rosa Quispe',
  repuesto: { id: 7, sku: 'PRG-BUJ-001', nombre: 'Bujía de iridio', unidad_medida: 'NIU' },
}

/** Sesión iniciada con ese rol, para la pantalla de lo pendiente. */
export function regularizar(rol: 'admin' | 'almacenero' | 'vendedor', rutas: Parameters<typeof servidor>[0]) {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({ 'GET /sesion': () => [200, { usuario: persona(rol) }], ...rutas })
}

export const pagina = (ingresos: Ingreso[]) => ({ ingresos, total: ingresos.length, pagina: 1, por_pagina: 25 })
