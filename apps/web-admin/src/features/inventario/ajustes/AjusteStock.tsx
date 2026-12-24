import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import type { Repuesto } from '@/features/catalogo/tipos'
import { FormularioAjuste } from '@/features/inventario/ajustes/FormularioAjuste'
import { Button } from '@/shared/ui/button'

/** El botón de la ficha y, al pulsarlo, el formulario en su lugar. */
export function AjusteStock({ repuesto, onAjustado }: { repuesto: Repuesto; onAjustado: () => void }) {
  const [estado, setEstado] = useState<'sin-abrir' | 'abierto' | 'cerrado'>('sin-abrir')

  if (estado !== 'abierto') {
    return (
      // Al cerrarse el formulario, el foco vuelve a quien lo abrió.
      <Button variant="outline" autoFocus={estado === 'cerrado'} onClick={() => setEstado('abierto')}>
        <SlidersHorizontal aria-hidden className="size-4" />
        Ajustar stock
      </Button>
    )
  }

  function guardado() {
    setEstado('cerrado')
    onAjustado()
  }

  return <FormularioAjuste repuesto={repuesto} onAjustado={guardado} onCancelar={() => setEstado('cerrado')} />
}
