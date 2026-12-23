import { Link } from 'react-router'
import { nombreDe, type Proveedor } from '@/features/compras/tipos'
import { cn } from '@/shared/cn'
import { DeBaja } from '@/shared/ui/de-baja'
import { CELDA, FIJA, FILA, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Proveedor', 'RUC', 'Contacto', 'Teléfono', 'Crédito', 'Entrega']
const CIFRAS = 4

const dias = (valor: Proveedor['dias_credito']) => (valor === null ? '—' : `${valor} ${Number(valor) === 1 ? 'día' : 'días'}`)

function Fila({ proveedor: p }: { proveedor: Proveedor }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-span-2 lg:py-1')}>
        <span className="flex flex-wrap items-center gap-2">
          <Link
            to={`/proveedores/${p.id}`}
            data-parada
            className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
          >
            {nombreDe(p)}
          </Link>
          {!p.activo && <DeBaja />}
        </span>
        {p.nombre_comercial && <span className="block text-xs text-muted-foreground">{p.razon_social}</span>}
      </td>
      <td className={cn(CELDA, "dato whitespace-nowrap max-sm:col-span-2 max-sm:before:content-['RUC_']")}>{p.ruc}</td>
      <td className={cn(CELDA, 'text-muted-foreground max-sm:col-start-1 max-sm:self-center')}>{p.contacto ?? '—'}</td>
      <td className={cn(CELDA, 'dato whitespace-nowrap max-sm:col-start-2 max-sm:text-right')}>
        {p.telefono ? (
          // Por encima del enlace que cubre la tarjeta, para poder llamar.
          <a
            href={`tel:${p.telefono.replace(/[^\d+]/g, '')}`}
            className="relative z-10 inline-flex min-h-11 items-center text-primary underline underline-offset-4 lg:min-h-9"
          >
            {p.telefono}
          </a>
        ) : (
          '—'
        )}
      </td>
      <td className={cn(CELDA, "dato text-right whitespace-nowrap max-sm:col-start-1 max-sm:text-left max-sm:text-xs max-sm:before:content-['Crédito_']")}>
        {dias(p.dias_credito)}
      </td>
      <td className={cn(CELDA, "dato text-right whitespace-nowrap max-sm:col-start-2 max-sm:text-xs max-sm:before:content-['Entrega_']")}>
        {dias(p.dias_entrega)}
      </td>
    </tr>
  )
}

export function TablaProveedores({ proveedores }: { proveedores: Proveedor[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {proveedores.map((p) => (
        <Fila key={p.id} proveedor={p} />
      ))}
    </Tabla>
  )
}

export function ProveedoresCargando() {
  return <TablaCargando etiqueta="Cargando proveedores" columnas={COLUMNAS} anchos={['w-44', 'w-24', 'w-32', 'w-24', 'w-14', 'w-14']} />
}
