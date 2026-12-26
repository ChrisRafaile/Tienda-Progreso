import { Link } from 'react-router'
import { Estado } from '@/features/compras/facturas/Estado'
import { importe, nombreDocumento, type ResumenCompra } from '@/features/compras/facturas/tipos'
import { cn } from '@/shared/cn'
import { fechaCorta } from '@/shared/fecha'
import { CELDA, ENLACE, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Documento', 'Proveedor', 'Emisión', 'Estado', 'Total']
const CIFRAS = 4

function Fila({ compra: c }: { compra: ResumenCompra }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-start-1 max-sm:row-start-1')}>
        <Link
          to={`/compras/${c.id}`}
          data-parada
          className={cn('dato whitespace-nowrap', ENLACE)}
        >
          {nombreDocumento(c)}
        </Link>
      </td>
      <td className={cn(CELDA, 'max-sm:col-span-2')}>{c.proveedor.nombre}</td>
      <td className={cn(CELDA, 'dato whitespace-nowrap text-muted-foreground max-sm:col-start-1 max-sm:self-center')}>
        {fechaCorta(c.fecha_emision)}
      </td>
      <td className={cn(CELDA, 'max-sm:col-start-2 max-sm:text-right')}>
        <Estado estado={c.estado} />
      </td>
      <td className={cn(CELDA, NUMERO, 'dato font-semibold whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1')}>
        {importe(c.total, c.moneda)}
      </td>
    </tr>
  )
}

export function TablaCompras({ compras }: { compras: ResumenCompra[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {compras.map((c) => (
        <Fila key={c.id} compra={c} />
      ))}
    </Tabla>
  )
}

export function ComprasCargando() {
  return <TablaCargando etiqueta="Cargando compras" columnas={COLUMNAS} anchos={['w-32', 'w-44', 'w-20', 'w-20', 'w-20']} />
}
