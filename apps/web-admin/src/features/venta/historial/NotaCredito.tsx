import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { FormularioNota } from '@/features/venta/historial/FormularioNota'
import type { Venta } from '@/features/venta/historial/tipos'
import { Button } from '@/shared/ui/button'

interface Props {
  venta: Venta
  onHecho: () => void
  onCancelar: () => void
}

/** Solo para el admin; la API lo vuelve a comprobar. */
export function NotaCredito({ venta, onHecho, onCancelar }: Props) {
  const [abierto, setAbierto] = useState(false)

  if (!abierto) {
    return (
      <Button variant="outline" className="self-start" onClick={() => setAbierto(true)}>
        <Undo2 aria-hidden className="size-4" />
        Emitir nota de crédito
      </Button>
    )
  }

  return (
    <FormularioNota
      venta={venta}
      onHecho={() => {
        setAbierto(false)
        onHecho()
      }}
      onCancelar={() => {
        setAbierto(false)
        onCancelar()
      }}
    />
  )
}
