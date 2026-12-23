import { TriangleAlert } from 'lucide-react'
import { Button } from '@/shared/ui/button'

export function EstadoError({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-danger-soft p-4">
      <p role="alert" className="flex items-start gap-2.5 text-sm font-medium text-destructive">
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
        <span>{mensaje}</span>
      </p>
      <Button variant="outline" onClick={reintentar}>
        Reintentar
      </Button>
    </div>
  )
}
