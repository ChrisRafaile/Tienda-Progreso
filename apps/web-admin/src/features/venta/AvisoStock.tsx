import { RefreshCw } from 'lucide-react'
import { IngresoRapido } from '@/features/compras/ingresos/IngresoRapido'
import type { LineaVenta } from '@/features/venta/tipos'
import { Button } from '@/shared/ui/button'

interface Props {
  linea: LineaVenta
  /** Solo el admin puede meter mercadería sin factura. */
  puedeIngresar: boolean
  refrescar: () => void
}

/** Salir de un «no alcanza» sin dejar la venta. */
export function AvisoStock({ linea, puedeIngresar, refrescar }: Props) {
  return (
    <div className="flex flex-col items-start gap-2 *:max-w-full">
      {puedeIngresar ? (
        <IngresoRapido repuesto={{ id: linea.id, stock_actual: linea.stock }} onIngresado={refrescar} />
      ) : (
        <p className="text-sm text-muted-foreground">Pide al administrador un ingreso rápido.</p>
      )}
      <Button variant="ghost" aria-label={`Volver a mirar el stock de ${linea.nombre}`} onClick={refrescar}>
        <RefreshCw aria-hidden className="size-4" />
        Volver a mirar el stock
      </Button>
    </div>
  )
}
