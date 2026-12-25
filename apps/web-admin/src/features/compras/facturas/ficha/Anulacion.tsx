import { anularCompra } from '@/features/compras/facturas/api'
import { type Compra, nombreDocumento } from '@/features/compras/facturas/tipos'
import { Anulacion } from '@/shared/ui/anulacion'
import { useAvisar } from '@/shared/ui/avisos'

/** Solo para el admin; la API lo vuelve a comprobar. */
export function AnulacionCompra({ compra, onHecho }: { compra: Compra; onHecho: () => void }) {
  const avisar = useAvisar()

  return (
    <Anulacion
      boton="Anular compra"
      etiqueta="Anular la compra"
      ayuda="Sale del stock lo que entró y el documento se puede volver a cargar."
      anular={async (motivo, clave) => {
        await anularCompra(compra.id, motivo, clave)
        avisar('exito', `${nombreDocumento(compra)} anulada.`)
        onHecho()
      }}
    />
  )
}
