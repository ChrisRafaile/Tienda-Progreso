import { anularVenta } from '@/features/venta/historial/api'
import type { Venta } from '@/features/venta/historial/tipos'
import { Anulacion } from '@/shared/ui/anulacion'
import { useAvisar } from '@/shared/ui/avisos'

interface Props {
  venta: Venta
  onHecho: () => void
  /** La caja pudo cerrarse entretanto: se vuelve a mirar. */
  onCancelar: () => void
}

/** Solo para el admin y con la caja abierta; la API lo vuelve a comprobar. */
export function AnulacionVenta({ venta, onHecho, onCancelar }: Props) {
  const avisar = useAvisar()

  if (!venta.caja_abierta) {
    return <p className="text-sm text-muted-foreground">La caja de esta venta ya se cerró: se corrige con nota de crédito.</p>
  }

  return (
    <Anulacion
      boton="Anular venta"
      etiqueta="Anular la venta"
      ayuda="La mercadería vuelve al stock y el cobro sale del arqueo. Devuelve el dinero al cliente."
      anular={async (motivo, clave) => {
        await anularVenta(venta.id, motivo, clave)
        avisar('exito', `Venta n.° ${venta.id} anulada.`)
        onHecho()
      }}
      onCancelar={onCancelar}
    />
  )
}
