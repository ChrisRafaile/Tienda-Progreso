import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { borrarCompra } from '@/features/compras/facturas/api'
import { type Compra, nombreDocumento } from '@/features/compras/facturas/tipos'
import { mensajeDe } from '@/shared/api'
import { useAvisar } from '@/shared/ui/avisos'
import { Button, buttonVariants } from '@/shared/ui/button'

/** Lo que se puede hacer mientras no haya movido stock. */
export function AccionesBorrador({ compra }: { compra: Compra }) {
  const navegar = useNavigate()
  const avisar = useAvisar()
  const [confirmando, setConfirmando] = useState(false)
  const [borrando, setBorrando] = useState(false)

  async function borrar() {
    setBorrando(true)
    try {
      await borrarCompra(compra.id)
      avisar('exito', `Borrador ${compra.serie}-${compra.numero} borrado.`)
      void navegar('/compras', { replace: true })
    } catch (error) {
      avisar('error', mensajeDe(error))
      setBorrando(false)
    }
  }

  if (confirmando) {
    return (
      <div role="group" aria-label="Confirmar el borrado" className="flex flex-wrap items-center gap-2 rounded-lg border bg-surface p-3">
        <p className="text-sm text-foreground">¿Borrar este borrador de {nombreDocumento(compra)}? No se puede deshacer.</p>
        <Button disabled={borrando} onClick={() => void borrar()}>
          Borrar definitivamente
        </Button>
        <Button variant="outline" autoFocus onClick={() => setConfirmando(false)}>
          Cancelar
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link to={`/compras/${compra.id}/editar`} className={buttonVariants({ variant: 'outline' })}>
        <Pencil aria-hidden className="size-4" />
        Corregir
      </Link>
      <Button variant="outline" onClick={() => setConfirmando(true)}>
        <Trash2 aria-hidden className="size-4" />
        Borrar borrador
      </Button>
    </div>
  )
}
