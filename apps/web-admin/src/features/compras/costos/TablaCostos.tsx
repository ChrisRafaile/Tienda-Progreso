import { Link } from 'react-router'
import { cantidad } from '@/features/catalogo/formato'
import type { Costo } from '@/features/compras/costos/tipos'
import { importe, nombreDocumento } from '@/features/compras/facturas/tipos'
import { cn } from '@/shared/cn'
import { fechaCorta } from '@/shared/fecha'
import { CELDA, FIJA, FILA, NUMERO, Tabla } from '@/shared/ui/tabla'

const COLUMNAS = ['Fecha', 'Proveedor', 'Documento', 'Cantidad', 'Costo unit.']
const CIFRAS = 3

function Documento({ costo, abrible }: { costo: Costo; abrible: boolean }) {
  if (!abrible) return <span className="dato">{nombreDocumento(costo)}</span>

  return (
    <Link to={`/compras/${costo.compra_id}`} className="dato inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
      {nombreDocumento(costo)}
    </Link>
  )
}

function Fila({ costo, abrible }: { costo: Costo; abrible: boolean }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'dato whitespace-nowrap text-foreground')}>{fechaCorta(costo.fecha_emision)}</td>
      <td className={cn(CELDA, 'text-foreground max-sm:col-span-2 max-sm:row-start-2')}>{costo.proveedor}</td>
      <td className={cn(CELDA, 'whitespace-nowrap text-foreground max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-self-end')}>
        <Documento costo={costo} abrible={abrible} />
      </td>
      <td className={cn(CELDA, NUMERO, "dato max-sm:text-left max-sm:before:content-['Cant._']")}>{cantidad(costo.cantidad)}</td>
      <td className={cn(CELDA, NUMERO, "dato font-semibold whitespace-nowrap max-sm:before:content-['Costo_']")}>
        {importe(costo.costo_soles)}
      </td>
    </tr>
  )
}

/** `abrible`: quien registra compras puede ir del costo a su documento. */
export function TablaCostos({ costos, abrible }: { costos: Costo[]; abrible: boolean }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {costos.map((costo) => (
        <Fila key={costo.id} costo={costo} abrible={abrible} />
      ))}
    </Tabla>
  )
}
