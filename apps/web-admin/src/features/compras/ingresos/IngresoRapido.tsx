import { PackagePlus } from 'lucide-react'
import { useState } from 'react'
import type { Repuesto } from '@/features/catalogo/tipos'
import { FormularioIngreso } from '@/features/compras/ingresos/FormularioIngreso'
import { Button } from '@/shared/ui/button'

/** El botón de la ficha y, al pulsarlo, el formulario en su lugar. */
export function IngresoRapido({ repuesto, onIngresado }: { repuesto: Repuesto; onIngresado: () => void }) {
  const [estado, setEstado] = useState<'sin-abrir' | 'abierto' | 'cerrado'>('sin-abrir')

  if (estado !== 'abierto') {
    return (
      // Al cerrarse el formulario, el foco vuelve a quien lo abrió.
      <Button variant="outline" className="self-start" autoFocus={estado === 'cerrado'} onClick={() => setEstado('abierto')}>
        <PackagePlus aria-hidden className="size-4" />
        Ingreso rápido
      </Button>
    )
  }

  function guardado() {
    setEstado('cerrado')
    onIngresado()
  }

  return <FormularioIngreso repuesto={repuesto} onIngresado={guardado} onCancelar={() => setEstado('cerrado')} />
}
