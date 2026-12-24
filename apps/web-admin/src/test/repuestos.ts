import { fireEvent, screen } from '@testing-library/react'
import type { Rol } from '@/features/acceso/tipos'
import type { Repuesto } from '@/features/catalogo/tipos'
import { persona, servidor } from '@/test/servidor'

export function repuesto(datos: Partial<Repuesto> = {}): Repuesto {
  return {
    id: 7,
    sku: 'PRG-BUJ-001',
    nombre: 'Bujía de iridio',
    descripcion: null,
    marca: 'NGK',
    categoria: 'Encendido',
    unidad_medida: 'NIU',
    ubicacion: 'A-03',
    precio_venta: '1250.00',
    costo_promedio: '18.3456',
    stock_actual: '4.000',
    stock_minimo: '2.000',
    activo: true,
    codigos: [{ tipo: 'oem', codigo: '90919-01253' }],
    ...datos,
  }
}

export const pagina = (repuestos: Repuesto[], extra: { total?: number; pagina?: number } = {}) => ({
  repuestos,
  total: repuestos.length,
  pagina: 1,
  por_pagina: 25,
  ...extra,
})

/** Sesión iniciada con ese rol y un catálogo con los repuestos dados. */
export function catalogo(rol: Rol, repuestos: Repuesto[] = [repuesto()], extra: Parameters<typeof servidor>[0] = {}) {
  localStorage.setItem('progreso.token', '1|abc')

  return servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /repuestos': () => [200, pagina(repuestos)],
    'GET /catalogo/opciones': () => [200, { marcas: ['NGK'], categorias: ['Encendido'] }],
    ...Object.fromEntries(repuestos.map((r) => [`GET /repuestos/${r.id}`, () => [200, { repuesto: r }] as [number, unknown]])),
    ...Object.fromEntries(repuestos.map((r) => [`GET /repuestos/${r.id}/equivalencias`, () => [200, { equivalentes: [] }] as [number, unknown]])),
    ...Object.fromEntries(repuestos.map((r) => [`GET /repuestos/${r.id}/compatibilidades`, () => [200, { compatibilidades: [] }] as [number, unknown]])),
    ...Object.fromEntries(repuestos.map((r) => [`GET /repuestos/${r.id}/costos`, () => [200, { costos: [], total: 0, pagina: 1, por_pagina: 10 }] as [number, unknown]])),
    ...Object.fromEntries(repuestos.map((r) => [`GET /repuestos/${r.id}/kardex`, () => [200, { movimientos: [], total: 0, pagina: 1, por_pagina: 10 }] as [number, unknown]])),
    'GET /vehiculos': () => [200, { vehiculos: [] }],
    ...extra,
  })
}

export const escribir = (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } })

export const pulsar = async (nombre: string | RegExp, rol: 'button' | 'link' = 'button') =>
  fireEvent.click(await screen.findByRole(rol, { name: nombre }))
