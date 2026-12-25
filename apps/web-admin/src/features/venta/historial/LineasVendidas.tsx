import { Link } from 'react-router'
import { cantidad, dinero } from '@/features/catalogo/formato'
import type { Venta } from '@/features/venta/historial/tipos'
import { cn } from '@/shared/cn'
import { CELDA, FIJA, FILA, NUMERO, Tabla } from '@/shared/ui/tabla'

const COLUMNAS = ['Repuesto', 'Cantidad', 'Precio', 'Rebaja', 'Importe']
const CIFRAS = 1

export function LineasVendidas({ lineas }: { lineas: Venta['lineas'] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {lineas.map((l) => (
        <tr key={l.id} className={FILA}>
          <td className={cn(CELDA, FIJA, 'max-sm:col-start-1 max-sm:row-start-1')}>
            <Link
              to={`/catalogo/${l.repuesto_id}`}
              className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
            >
              {l.descripcion}
            </Link>
            <span className="dato block text-xs text-muted-foreground">{l.sku}</span>
            {Number(l.devuelto) > 0 && <span className="dato block text-xs font-semibold text-warning">Devuelto: {cantidad(l.devuelto)}</span>}
          </td>
          <td className={cn(CELDA, NUMERO, 'dato whitespace-nowrap max-sm:col-start-1 max-sm:text-left max-sm:before:content-["Cantidad_"]')}>
            {cantidad(l.cantidad)}
          </td>
          <td className={cn(CELDA, NUMERO, 'dato whitespace-nowrap max-sm:col-start-2 max-sm:before:content-["a_"]')}>
            {dinero(l.precio_unitario)}
          </td>
          <td className={cn(CELDA, NUMERO, 'dato whitespace-nowrap max-sm:col-span-2 max-sm:text-left max-sm:before:content-["Rebaja_"]', Number(l.descuento) === 0 && 'max-sm:hidden')}>
            {Number(l.descuento) === 0 ? '—' : dinero(l.descuento)}
          </td>
          <td className={cn(CELDA, NUMERO, 'dato font-semibold whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1')}>
            {dinero(l.total)}
          </td>
        </tr>
      ))}
    </Tabla>
  )
}
