import { Trash2 } from 'lucide-react'
import { cantidad, dinero } from '@/features/catalogo/formato'
import { AvisoStock } from '@/features/venta/AvisoStock'
import { cuentaLinea, soles } from '@/features/venta/cuenta'
import type { LineaVenta } from '@/features/venta/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'

interface Props {
  linea: LineaVenta
  esAdmin: boolean
  rechazo: string | undefined
  editar: (cambios: Partial<LineaVenta>) => void
  quitar: () => void
  refrescar: () => void
  volver: () => void
}

export function FilaVenta({ linea, esAdmin, rechazo, editar, quitar, refrescar, volver }: Props) {
  const { total, sinStock, errorCantidad, errorRebaja } = cuentaLinea(linea, esAdmin)

  return (
    <li className="flex flex-col gap-3 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm">
          <span className="block font-semibold text-foreground">{linea.nombre}</span>
          <span className="dato block text-xs text-muted-foreground">
            {linea.sku} · {dinero(linea.precio)} c/u · hay {cantidad(linea.stock)}
          </span>
        </p>
        <p className="dato font-semibold whitespace-nowrap text-foreground">{dinero(soles(total))}</p>
      </div>
      <div className="grid grid-cols-[1fr_1fr_auto] items-start gap-2 sm:grid-cols-[8rem_8rem_auto]" onKeyDown={(e) => enterAlSiguiente(e, volver)}>
        <Campo
          etiqueta="Cantidad"
          aria-label={`Cantidad de ${linea.nombre}`}
          inputMode="decimal"
          autoComplete="off"
          className="dato"
          value={linea.cantidad}
          onChange={(e) => editar({ cantidad: e.target.value })}
          error={errorCantidad}
        />
        <Campo
          etiqueta="Rebaja (S/)"
          aria-label={`Rebaja de ${linea.nombre} en soles`}
          inputMode="decimal"
          autoComplete="off"
          className="dato"
          value={linea.rebaja}
          onChange={(e) => editar({ rebaja: e.target.value })}
          error={errorRebaja}
        />
        <Button variant="ghost" className="mt-6 size-11 px-0" aria-label={`Quitar ${linea.nombre}`} onClick={quitar}>
          <Trash2 aria-hidden className="size-4" />
        </Button>
      </div>
      {rechazo && <p className="text-sm text-destructive">{rechazo}</p>}
      {sinStock && <AvisoStock linea={linea} puedeIngresar={esAdmin} refrescar={refrescar} />}
    </li>
  )
}
