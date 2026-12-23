import { type ReactNode, type Ref, useId } from 'react'
import { cn } from '@/shared/cn'

interface Props {
  titulo: string
  /** Para devolver el foco cuando desaparece la fila que lo tenía. */
  tituloRef?: Ref<HTMLHeadingElement>
  accion?: ReactNode
  children: ReactNode
}

/** Panel con encabezado. El contenido pone su propio relleno. */
export function Seccion({ titulo, tituloRef, accion, children }: Props) {
  const id = useId()

  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-lg border bg-surface">
      <div className={cn('flex flex-wrap items-center justify-between gap-3 border-b bg-canvas/50 px-4', accion ? 'py-1.5' : 'py-2.5')}>
        <h2 id={id} ref={tituloRef} tabIndex={-1} className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {titulo}
        </h2>
        {accion}
      </div>
      {children}
    </section>
  )
}
