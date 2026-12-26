import { ChartColumn, ClipboardCheck, ClipboardList, Contact, FileText, History, House, type LucideIcon, Package, PackageMinus, ReceiptText, ShoppingCart, Store, Truck, Users, Wallet } from 'lucide-react'
import type { Rol } from '@/features/acceso/tipos'

interface Seccion {
  ruta: string
  etiqueta: string
  Icono: LucideIcon
  grupo: 'Operación' | 'Administración'
  roles?: Rol[]
}

/** Solo las secciones ya construidas. El permiso real lo exige la API. */
export const SECCIONES: Seccion[] = [
  { ruta: '/', etiqueta: 'Inicio', Icono: House, grupo: 'Operación' },
  { ruta: '/catalogo', etiqueta: 'Catálogo', Icono: Package, grupo: 'Operación' },
  { ruta: '/vender', etiqueta: 'Vender', Icono: ShoppingCart, grupo: 'Operación', roles: ['admin', 'vendedor'] },
  { ruta: '/ventas', etiqueta: 'Ventas', Icono: History, grupo: 'Operación', roles: ['admin', 'vendedor'] },
  { ruta: '/caja', etiqueta: 'Caja', Icono: Wallet, grupo: 'Operación', roles: ['admin', 'vendedor'] },
  { ruta: '/comprobantes', etiqueta: 'Comprobantes', Icono: FileText, grupo: 'Operación', roles: ['admin', 'contador'] },
  { ruta: '/clientes', etiqueta: 'Clientes', Icono: Contact, grupo: 'Operación', roles: ['admin', 'vendedor', 'contador'] },
  { ruta: '/compras', etiqueta: 'Compras', Icono: ReceiptText, grupo: 'Operación', roles: ['admin', 'almacenero'] },
  { ruta: '/ingresos', etiqueta: 'Por regularizar', Icono: ClipboardList, grupo: 'Operación', roles: ['admin', 'almacenero'] },
  { ruta: '/proveedores', etiqueta: 'Proveedores', Icono: Truck, grupo: 'Operación', roles: ['admin', 'almacenero'] },
  { ruta: '/conteo', etiqueta: 'Conteo inicial', Icono: ClipboardCheck, grupo: 'Operación', roles: ['admin', 'almacenero'] },
  { ruta: '/stock-minimo', etiqueta: 'Stock mínimo', Icono: PackageMinus, grupo: 'Operación', roles: ['admin', 'almacenero'] },
  { ruta: '/reportes', etiqueta: 'Reportes', Icono: ChartColumn, grupo: 'Administración', roles: ['admin', 'contador'] },
  { ruta: '/tienda', etiqueta: 'Tienda', Icono: Store, grupo: 'Administración', roles: ['admin'] },
  { ruta: '/usuarios', etiqueta: 'Usuarios', Icono: Users, grupo: 'Administración', roles: ['admin'] },
]

export const seccionDe = (pathname: string) =>
  SECCIONES.find((s) => s.ruta !== '/' && pathname.startsWith(s.ruta))?.etiqueta ?? 'Inicio'
