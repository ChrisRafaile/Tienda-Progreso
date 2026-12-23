import type { Rol } from '@/features/acceso/tipos'
import type { Compra, LineaCompra } from '@/features/compras/facturas/tipos'
import { INGRESO } from '@/test/ingresos'
import { persona, servidor } from '@/test/servidor'

export const LINEA: LineaCompra = {
  id: 31,
  repuesto: { id: 7, sku: 'PRG-BUJ-001', nombre: 'Bujía de iridio', unidad_medida: 'NIU' },
  cantidad: '10.000',
  precio_unitario: '12.5000',
  costo_unitario: '12.5000',
  costo_soles: '12.5000',
  total: '125.00',
  precio_venta: '40.00',
  alerta: null,
}

export function compra(datos: Partial<Compra> = {}): Compra {
  return {
    id: 5,
    proveedor: { id: 4, nombre: 'Andina Repuestos' },
    tipo_documento: '01',
    serie: 'F001',
    numero: '123',
    fecha_emision: '2026-12-22',
    moneda: 'PEN',
    tipo_cambio: '1.0000',
    precios_con_igv: false,
    subtotal: '125.00',
    igv: '22.50',
    total: '147.50',
    estado: 'borrador',
    lineas: [LINEA],
    ...datos,
  }
}

export const ficha = (datos: Partial<Compra> = {}, pendientes = [] as (typeof INGRESO)[]) => ({
  compra: compra(datos),
  ingresos_pendientes: pendientes,
})

export const listado = (compras: Compra[]) => ({ compras, total: compras.length, pagina: 1, por_pagina: 25 })

export function sesion(rol: Rol, rutas: Parameters<typeof servidor>[0]) {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({ 'GET /sesion': () => [200, { usuario: persona(rol) }], ...rutas })
}
