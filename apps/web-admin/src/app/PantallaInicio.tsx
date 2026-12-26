import { ArrowRight, ChartColumn, ClipboardCheck, ClipboardList, FileText, History, Package, PackageMinus, ReceiptText, ShieldCheck, ShoppingCart, Truck, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { ROLES, type Usuario } from '@/features/acceso/tipos'
import { puedeCobrar } from '@/features/caja/tipos'
import { puedeComprar } from '@/features/compras/tipos'
import { AnteSunat } from '@/features/comprobantes/AnteSunat'
import { puedeVerComprobantes } from '@/features/comprobantes/tipos'
import { puedeContar } from '@/features/inventario/conteo/tipos'
import { ResumenMinimo } from '@/features/inventario/minimo/ResumenMinimo'
import { puedeVerMinimo } from '@/features/inventario/minimo/tipos'
import { puedeVerReportes } from '@/features/reportes/tipos'
import { VentasDeHoy } from '@/features/reportes/VentasDeHoy'
import { buttonVariants } from '@/shared/ui/button'

interface Modulo {
  ruta: string
  titulo: string
  detalle: string
  Icono: typeof Package
}

const MODULOS_ADMIN: Modulo[] = [
  { ruta: '/usuarios', titulo: 'Usuarios y roles', detalle: 'Control de acceso del personal de tienda.', Icono: Users },
]

const MODULO_COMPRAS: Modulo = {
  ruta: '/compras',
  titulo: 'Compras',
  detalle: 'Facturas y boletas que suman stock y actualizan el costo.',
  Icono: ReceiptText,
}

const MODULO_INGRESOS: Modulo = {
  ruta: '/ingresos',
  titulo: 'Por regularizar',
  detalle: 'Lo que entró sin factura y todavía la espera.',
  Icono: ClipboardList,
}

const MODULO_CONTEO: Modulo = {
  ruta: '/conteo',
  titulo: 'Conteo inicial',
  detalle: 'Lo que hay en cada anaquel, una sola vez.',
  Icono: ClipboardCheck,
}

const MODULO_VENTA: Modulo = {
  ruta: '/vender',
  titulo: 'Vender',
  detalle: 'Mostrador: leer o buscar, cobrar y dar el vuelto.',
  Icono: ShoppingCart,
}

const MODULO_VENTAS: Modulo = {
  ruta: '/ventas',
  titulo: 'Ventas',
  detalle: 'Historial del mostrador, con sus cobros.',
  Icono: History,
}

const MODULO_COMPROBANTES: Modulo = {
  ruta: '/comprobantes',
  titulo: 'Comprobantes',
  detalle: 'Lo emitido, su estado ante SUNAT y sus archivos.',
  Icono: FileText,
}

const MODULO_REPORTES: Modulo = {
  ruta: '/reportes',
  titulo: 'Reportes',
  detalle: 'Ventas por día, medio de pago y vendedor.',
  Icono: ChartColumn,
}

const MODULO_CAJA: Modulo = {
  ruta: '/caja',
  titulo: 'Caja',
  detalle: 'Apertura, ingresos, egresos y arqueo del mostrador.',
  Icono: Wallet,
}

const MODULO_MINIMO: Modulo = {
  ruta: '/stock-minimo',
  titulo: 'Stock mínimo',
  detalle: 'Lo que está por agotarse y hay que reponer.',
  Icono: PackageMinus,
}

const MODULO_PROVEEDORES: Modulo = {
  ruta: '/proveedores',
  titulo: 'Proveedores',
  detalle: 'RUC, contacto y plazos de quienes abastecen la tienda.',
  Icono: Truck,
}

const MODULO_CATALOGO: Modulo = {
  ruta: '/catalogo',
  titulo: 'Catálogo de repuestos',
  detalle: 'Consulta por SKU, OEM, código de barras y anaquel.',
  Icono: Package,
}

function ListaModulos({ modulos }: { modulos: Modulo[] }) {
  return (
    <section aria-labelledby="titulo-modulos" className="overflow-hidden rounded-lg border bg-surface">
      <div className="border-b bg-canvas/50 px-4 py-2.5">
        <h2 id="titulo-modulos" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Módulos disponibles
        </h2>
      </div>
      <ul className="divide-y">
        {modulos.map(({ ruta, titulo, detalle, Icono }) => (
          <li key={ruta}>
            <Link
              to={ruta}
              className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-elevated motion-reduce:transition-none"
            >
              <Icono aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{titulo}</span>
                <span className="block text-xs text-muted-foreground">{detalle}</span>
              </span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function PantallaInicio({ usuario }: { usuario: Usuario }) {
  const esAdmin = usuario.rol === 'admin'
  const modulos = [
    MODULO_CATALOGO,
    ...(puedeCobrar(usuario.rol) ? [MODULO_VENTA, MODULO_VENTAS, MODULO_CAJA] : []),
    ...(puedeVerComprobantes(usuario.rol) ? [MODULO_COMPROBANTES] : []),
    ...(puedeVerReportes(usuario.rol) ? [MODULO_REPORTES] : []),
    ...(puedeComprar(usuario.rol) ? [MODULO_COMPRAS, MODULO_INGRESOS, MODULO_PROVEEDORES] : []),
    ...(puedeContar(usuario.rol) ? [MODULO_CONTEO] : []),
    ...(puedeVerMinimo(usuario.rol) ? [MODULO_MINIMO] : []),
    ...(esAdmin ? MODULOS_ADMIN : []),
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start gap-3 border-b pb-5">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-primary">
          <ShieldCheck aria-hidden className="size-3.5" />
          {ROLES[usuario.rol]}
        </span>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Hola, {usuario.nombre}</h1>
        <p className="max-w-xl text-sm text-muted-foreground">
          Ingresaste como {ROLES[usuario.rol].toLowerCase()}.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link to="/catalogo" className={buttonVariants()}>
            Ver el catálogo
            <ArrowRight aria-hidden className="size-4" />
          </Link>
          {esAdmin && (
            <Link to="/usuarios" className={buttonVariants({ variant: 'outline' })}>
              Gestionar usuarios
            </Link>
          )}
        </div>
      </div>
      {puedeVerReportes(usuario.rol) && <VentasDeHoy />}
      {puedeVerComprobantes(usuario.rol) && <AnteSunat siempre />}
      {puedeVerMinimo(usuario.rol) && <ResumenMinimo />}
      <ListaModulos modulos={modulos} />
    </div>
  )
}
