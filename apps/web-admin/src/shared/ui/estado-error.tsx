import { TriangleAlert } from 'lucide-react'
import { Boton } from '@/shared/ui/boton'

export function EstadoError({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border bg-danger-soft p-4">
      <p role="alert" className="flex gap-2 text-destructive">
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
        {mensaje}
      </p>
      <Boton onClick={reintentar}>Reintentar</Boton>
    </div>
  )
}
