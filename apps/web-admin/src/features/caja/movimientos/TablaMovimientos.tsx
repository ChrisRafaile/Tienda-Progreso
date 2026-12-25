import type { MovimientoCaja } from '@/features/caja/tipos'
import { dinero } from '@/features/catalogo/formato'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { CELDA, FIJA, FILA, NUMERO, Tabla } from '@/shared/ui/tabla'

const COLUMNAS = ['Fecha', 'Motivo', 'Monto']
const CIFRAS = 2

function Fila({ m }: { m: MovimientoCaja }) {
  const entra = m.tipo === 'ingreso'

  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-start-1 max-sm:row-start-1')}>
        <span className="dato whitespace-nowrap text-foreground">{fechaHora(m.fecha)}</span>
        <span className="block text-xs text-muted-foreground">{m.usuario}</span>
      </td>
      <td className={cn(CELDA, 'text-foreground max-sm:col-span-2')}>
        <span className="block text-xs font-semibold text-muted-foreground">{entra ? 'Ingreso' : 'Egreso'}</span>
        {m.motivo}
      </td>
      <td
        className={cn(
          CELDA,
          NUMERO,
          'dato font-semibold whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1',
          entra ? 'text-success' : 'text-destructive',
        )}
      >
        {entra ? '+' : '−'}
        {dinero(m.monto)}
      </td>
    </tr>
  )
}

export function TablaMovimientos({ movimientos }: { movimientos: MovimientoCaja[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {movimientos.map((m) => (
        <Fila key={m.id} m={m} />
      ))}
    </Tabla>
  )
}
