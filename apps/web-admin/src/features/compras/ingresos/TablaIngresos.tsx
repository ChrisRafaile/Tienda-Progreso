import { Link } from 'react-router'
import { cantidad } from '@/features/catalogo/formato'
import type { Ingreso } from '@/features/compras/tipos'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Repuesto', 'Motivo', 'Ingresó', 'Fecha', 'Cantidad']
const CIFRAS = 4

function Fila({ ingreso: { repuesto: r, ...ingreso } }: { ingreso: Ingreso }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-start-1 max-sm:row-start-1 lg:py-1')}>
        <Link
          to={`/catalogo/${r.id}`}
          data-parada
          className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
        >
          {r.nombre}
        </Link>
        <span className="dato block text-xs text-muted-foreground">{r.sku}</span>
      </td>
      <td className={cn(CELDA, 'break-words max-sm:col-span-2')}>{ingreso.motivo}</td>
      <td className={cn(CELDA, 'text-muted-foreground max-sm:col-start-1 max-sm:text-xs')}>{ingreso.usuario}</td>
      <td className={cn(CELDA, 'dato whitespace-nowrap text-muted-foreground max-sm:col-start-2 max-sm:text-right max-sm:text-xs')}>
        {fechaHora(ingreso.fecha)}
      </td>
      <td className={cn(CELDA, NUMERO, 'dato font-semibold whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1')}>
        {cantidad(ingreso.cantidad)}
      </td>
    </tr>
  )
}

export function TablaIngresos({ ingresos }: { ingresos: Ingreso[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {ingresos.map((ingreso) => (
        <Fila key={ingreso.id} ingreso={ingreso} />
      ))}
    </Tabla>
  )
}

export function IngresosCargando() {
  return <TablaCargando etiqueta="Cargando ingresos" columnas={COLUMNAS} anchos={['w-44', 'w-48', 'w-24', 'w-28', 'w-8']} />
}
