import type { ReactNode } from 'react'
import { dinero } from '@/features/catalogo/formato'
import type { Venta } from '@/features/venta/historial/tipos'
import { MEDIOS } from '@/features/venta/tipos'
import { cn } from '@/shared/cn'
import { Seccion } from '@/shared/ui/seccion'

function Cifra({ nombre, fuerte, children }: { nombre: string; fuerte?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-muted-foreground">{nombre}</dt>
      <dd className={cn('dato text-right text-foreground', fuerte && 'text-xl font-semibold')}>{children}</dd>
    </div>
  )
}

const hay = (monto: string) => Number(monto) > 0

export function Resumen({ venta }: { venta: Venta }) {
  const importes: [string, string, boolean][] = [
    ['Rebajas', venta.descuento, hay(venta.descuento)],
    ['De ellas, redondeo', venta.redondeo, hay(venta.redondeo)],
    ['Op. gravada', venta.op_gravada, true],
    ['Op. exonerada', venta.op_exonerada, hay(venta.op_exonerada)],
    ['Op. inafecta', venta.op_inafecta, hay(venta.op_inafecta)],
    ['IGV', venta.igv, true],
  ]

  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      <Seccion titulo="Cobro">
        <dl className="flex flex-col gap-1 p-4">
          {venta.pagos.map((p) => (
            <Cifra key={p.medio} nombre={MEDIOS[p.medio]}>
              {dinero(p.monto)}
              {p.referencia && <span className="block text-xs text-muted-foreground">Ref. {p.referencia}</span>}
            </Cifra>
          ))}
        </dl>
      </Seccion>
      <Seccion titulo="Importes">
        <dl className="flex flex-col gap-1 p-4">
          {importes.map(([nombre, monto, visible]) => visible && <Cifra key={nombre} nombre={nombre}>{dinero(monto)}</Cifra>)}
          <Cifra nombre="Total" fuerte>
            {dinero(venta.total)}
          </Cifra>
        </dl>
      </Seccion>
    </div>
  )
}
