import type { Rol } from '@/features/acceso/tipos'
import { paginado } from '@/test/caja'
import { abrir, persona, servidor } from '@/test/servidor'

export const FILA = {
  id: 12,
  fecha: '2026-03-10T04:30:00+00:00',
  caja_id: 3,
  vendedor: 'Luis Ramos',
  total: '52.35',
  estado: 'completada',
  medios: ['yape', 'efectivo'],
  con_nota: false,
}

export const VENTA = {
  ...FILA,
  caja_abierta: true,
  op_gravada: '44.36',
  op_exonerada: '0.00',
  op_inafecta: '0.00',
  igv: '7.99',
  redondeo: '0.05',
  descuento: '2.05',
  anulada_en: null,
  anulada_motivo: null,
  comprobante: null,
  notas: [],
  lineas: [
    {
      id: 1,
      repuesto_id: 7,
      sku: 'PRG-BUJ-001',
      descripcion: 'Bujía de iridio',
      cantidad: '2.000',
      precio_unitario: '27.20',
      descuento: '2.05',
      total: '52.35',
      devuelto: '0.000',
      devuelto_total: '0.00',
    },
  ],
  pagos: [
    { medio: 'yape', monto: '20.00', referencia: 'A-55' },
    { medio: 'efectivo', monto: '32.30', referencia: null },
  ],
}

type Rutas = Parameters<typeof servidor>[0]

/** Sesión con ese rol en `ruta`, con una venta en la lista y dos vendedores para filtrar. */
export function ventas(ruta = '/ventas', rol: Rol = 'admin', extra: Rutas = {}) {
  localStorage.setItem('progreso.token', '1|abc')
  const llamadas = servidor({
    'GET /sesion': () => [200, { usuario: persona(rol) }],
    'GET /ventas': () => [200, paginado('ventas', [FILA])],
    'GET /ventas/vendedores': () => [200, paginado('vendedores', [{ id: 4, nombre: 'Luis Ramos' }, { id: 1, nombre: 'Rosa Quispe' }])],
    'GET /ventas/12': () => [200, { venta: VENTA }],
    ...extra,
  })
  abrir(ruta)

  return llamadas
}
