import { ChartColumn } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { EstadoVacio } from '@/shared/ui/estado-vacio'

export function RangoLargo({ verEsteMes }: { verEsteMes: () => void }) {
  return (
    <EstadoVacio Icono={ChartColumn} mensaje="El rango es de un año como máximo.">
      <Button variant="outline" onClick={verEsteMes}>
        Ver este mes
      </Button>
    </EstadoVacio>
  )
}
