import { type ComponentProps, type ReactNode, useId } from 'react'
import { cn } from '@/shared/cn'

const CONTROL = 'min-h-11 w-full rounded-md border border-input bg-surface px-3 text-base aria-invalid:border-destructive'

interface Comun {
  etiqueta: string
  error?: string | undefined
}

/** Etiqueta, control y error enlazados para lectores de pantalla. */
function Envoltura({ id, etiqueta, error, children }: Comun & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {etiqueta}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

const enlaces = (id: string, error?: string) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : undefined,
})

export function Campo({ etiqueta, error, className, ...props }: Comun & ComponentProps<'input'>) {
  const id = useId()
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error}>
      <input {...props} {...enlaces(id, error)} className={cn(CONTROL, className)} />
    </Envoltura>
  )
}

export function Selector({ etiqueta, error, className, ...props }: Comun & ComponentProps<'select'>) {
  const id = useId()
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error}>
      <select {...props} {...enlaces(id, error)} className={cn(CONTROL, className)} />
    </Envoltura>
  )
}
