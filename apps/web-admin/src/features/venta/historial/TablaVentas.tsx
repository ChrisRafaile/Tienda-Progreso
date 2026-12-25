import { Link } from 'react-router'
import { dinero } from '@/features/catalogo/formato'
import { type FilaVendida, nombresDe } from '@/features/venta/historial/tipos'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Venta', 'Vendedor', 'Pago', 'Estado', 'Total']
const CIFRAS = 4

function Fila({ venta: v }: { venta: FilaVendida }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-start-1 max-sm:row-start-1')}>
        <Link
          to={`/ventas/${v.id}`}
          data-parada
          className="dato font-semibold whitespace-nowrap text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
        >
          Venta n.° {v.id}
        </Link>
        <span className="dato block text-xs whitespace-nowrap text-muted-foreground">{fechaHora(v.fecha)}</span>
      </td>
      <td className={cn(CELDA, 'max-sm:col-span-2')}>{v.vendedor}</td>
      <td className={cn(CELDA, 'text-muted-foreground max-sm:col-start-1')}>{nombresDe(v.medios)}</td>
      <td className={cn(CELDA, 'max-sm:col-start-2 max-sm:text-right')}>
        <span className={v.estado === 'anulada' ? 'font-semibold text-destructive' : 'text-muted-foreground'}>
          {v.estado === 'anulada' ? 'Anulada' : v.con_nota ? 'Con nota de crédito' : 'Completada'}
        </span>
      </td>
      <td className={cn(CELDA, NUMERO, 'dato font-semibold whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1')}>
        {dinero(v.total)}
      </td>
    </tr>
  )
}

export function TablaVentas({ ventas }: { ventas: FilaVendida[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {ventas.map((v) => (
        <Fila key={v.id} venta={v} />
      ))}
    </Tabla>
  )
}

export function VentasCargando() {
  return <TablaCargando etiqueta="Cargando ventas" columnas={COLUMNAS} anchos={['w-32', 'w-32', 'w-24', 'w-20', 'w-20']} />
}
