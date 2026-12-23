import type { ComponentProps } from 'react'
import { cn } from '@/shared/cn'

const VARIANTES = {
  primario: 'bg-primary font-semibold text-primary-foreground hover:bg-primary-hover',
  secundario: 'border border-input bg-surface hover:bg-elevated',
  texto: 'hover:bg-elevated',
}

type Props = ComponentProps<'button'> & { variante?: keyof typeof VARIANTES }

export function Boton({ variante = 'secundario', className, type = 'button', ...props }: Props) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-sm disabled:cursor-default disabled:opacity-60',
        VARIANTES[variante],
        className,
      )}
      {...props}
    />
  )
}
