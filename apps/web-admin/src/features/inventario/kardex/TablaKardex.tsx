import { Link } from 'react-router'
import { cantidad } from '@/features/catalogo/formato'
import { nombreDocumento } from '@/features/compras/facturas/tipos'
import { type Movimiento, MOVIMIENTOS } from '@/features/inventario/kardex/tipos'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { CELDA, FIJA, FILA, NUMERO, Tabla } from '@/shared/ui/tabla'

const COLUMNAS = ['Fecha', 'Movimiento', 'Quién', 'Motivo', 'Documento', 'Cantidad', 'Stock']
const CIFRAS = 5
/** En la tarjeta del teléfono, a todo el ancho. */
const ANCHA = 'max-sm:col-span-2 max-sm:empty:hidden'

/** El signo dice lo mismo que el color. */
function Cantidad({ valor }: { valor: string }) {
  const entra = Number(valor) > 0

  return (
    <span className={cn('font-semibold', entra ? 'text-success' : 'text-destructive')}>
      {entra ? '+' : '−'}
      {cantidad(valor.replace('-', ''))}
    </span>
  )
}

function Documento({ documento }: { documento: NonNullable<Movimiento['documento']> }) {
  return (
    <>
      <Link to={`/compras/${documento.compra_id}`} className="dato inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
        {nombreDocumento(documento)}
      </Link>
      <span className="block text-xs text-muted-foreground">{documento.proveedor}</span>
    </>
  )
}

function Fila({ m }: { m: Movimiento }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'dato whitespace-nowrap text-foreground')}>{fechaHora(m.fecha)}</td>
      <td className={cn(CELDA, 'text-foreground max-sm:justify-self-end max-sm:font-semibold')}>{MOVIMIENTOS[m.tipo]}</td>
      <td className={cn(CELDA, ANCHA, 'text-muted-foreground')}>{m.usuario}</td>
      <td className={cn(CELDA, ANCHA, 'text-foreground sm:min-w-48')}>{m.motivo}</td>
      <td className={cn(CELDA, ANCHA, 'text-foreground sm:pb-1.5 lg:pb-1.5')}>{m.documento && <Documento documento={m.documento} />}</td>
      <td className={cn(CELDA, NUMERO, "dato max-sm:text-left max-sm:before:content-['Cant._']")}>
        <Cantidad valor={m.cantidad} />
      </td>
      <td className={cn(CELDA, NUMERO, "dato font-semibold max-sm:before:content-['Stock_']")}>{cantidad(m.stock_resultante)}</td>
    </tr>
  )
}

export function TablaKardex({ movimientos }: { movimientos: Movimiento[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {movimientos.map((m) => (
        <Fila key={m.id} m={m} />
      ))}
    </Tabla>
  )
}
