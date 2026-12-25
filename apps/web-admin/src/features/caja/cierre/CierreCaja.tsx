import { Lock } from 'lucide-react'
import { useState } from 'react'
import { FormularioCierre } from '@/features/caja/cierre/FormularioCierre'
import { Button } from '@/shared/ui/button'
import { Seccion } from '@/shared/ui/seccion'

/** Arqueo a ciegas: se cuenta el cajón sin saber cuánto debería haber. */
export function CierreCaja({ cajaId }: { cajaId: number }) {
  const [estado, setEstado] = useState<'sin-abrir' | 'abierto' | 'cerrado'>('sin-abrir')

  return (
    <Seccion titulo="Cierre">
      {estado === 'abierto' ? (
        <FormularioCierre cajaId={cajaId} onCancelar={() => setEstado('cerrado')} />
      ) : (
        <div className="flex flex-col items-start gap-3 p-4">
          <p className="text-sm text-muted-foreground">Cuenta el efectivo del cajón antes de empezar. El resultado se muestra al cerrar.</p>
          <Button variant="outline" autoFocus={estado === 'cerrado'} onClick={() => setEstado('abierto')}>
            <Lock aria-hidden className="size-4" />
            Cerrar caja
          </Button>
        </div>
      )}
    </Seccion>
  )
}
