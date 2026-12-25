import { Link } from 'react-router'
import { Diferencia } from '@/features/caja/Diferencia'
import type { FilaCaja } from '@/features/caja/tipos'
import { dinero } from '@/features/catalogo/formato'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Abierta', 'Cerrada', 'Contado', 'Resultado']
const CIFRAS = 2
/** La segunda línea de una celda: quién, o contra qué se compara. */
const DEBAJO = 'block text-xs text-muted-foreground'

function Fila({ caja: c }: { caja: FilaCaja }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-span-2')}>
        <Link
          to={`/caja/${c.id}`}
          className="dato font-semibold whitespace-nowrap text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
        >
          {fechaHora(c.abierta_en)}
        </Link>
        <span className={DEBAJO}>Abrió {c.abierta_por}</span>
      </td>
      <td className={cn(CELDA, 'text-muted-foreground max-sm:col-span-2', !c.cerrada_en && 'max-sm:hidden')}>
        {c.cerrada_en ? (
          <>
            <span className="dato whitespace-nowrap max-sm:before:content-['Cerrada_']">{fechaHora(c.cerrada_en)}</span>
            <span className={DEBAJO}>Cerró {c.cerrada_por}</span>
          </>
        ) : (
          '—'
        )}
      </td>
      <td className={cn(CELDA, NUMERO, 'dato whitespace-nowrap max-sm:text-left')}>
        {c.monto_contado === null ? (
          '—'
        ) : (
          <>
            <span className="max-sm:before:content-['Contado_']">{dinero(c.monto_contado)}</span>
            <span className={DEBAJO}>Debía {dinero(c.monto_esperado ?? '0')}</span>
          </>
        )}
      </td>
      <td className={cn(CELDA, NUMERO, 'max-sm:self-end')}>
        {c.diferencia === null ? <span className="font-semibold text-warning">Abierta</span> : <Diferencia valor={c.diferencia} />}
      </td>
    </tr>
  )
}

export function TablaCajas({ cajas }: { cajas: FilaCaja[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {cajas.map((c) => (
        <Fila key={c.id} caja={c} />
      ))}
    </Tabla>
  )
}

export function CajasCargando() {
  return <TablaCargando etiqueta="Cargando cajas" columnas={COLUMNAS} anchos={['w-32', 'w-32', 'w-20', 'w-24']} />
}
