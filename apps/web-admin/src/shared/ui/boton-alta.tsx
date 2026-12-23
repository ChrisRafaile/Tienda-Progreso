import { Plus, X } from 'lucide-react'
import { Button } from '@/shared/ui/button'

/** Abre y cierra el alta dentro de un panel. */
export function BotonAlta({ abierto, etiqueta, onClick }: { abierto: boolean; etiqueta: string; onClick: () => void }) {
  const Icono = abierto ? X : Plus

  return (
    <Button variant="outline" aria-expanded={abierto} onClick={onClick} className="px-3 text-xs">
      <Icono aria-hidden className="size-3.5" />
      {abierto ? 'Cerrar' : etiqueta}
    </Button>
  )
}
