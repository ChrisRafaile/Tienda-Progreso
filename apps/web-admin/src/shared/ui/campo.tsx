import { type ComponentProps, type ReactNode, useId } from 'react'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { NativeSelect } from '@/shared/ui/native-select'

interface Comun {
  etiqueta: string
  error?: string | undefined
}

/** Etiqueta, control y error enlazados para lectores de pantalla. */
function Envoltura({ id, etiqueta, error, children }: Comun & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{etiqueta}</Label>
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

export function Campo({ etiqueta, error, ...props }: Comun & ComponentProps<'input'>) {
  const id = useId()
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error}>
      <Input {...props} {...enlaces(id, error)} />
    </Envoltura>
  )
}

export function Selector({ etiqueta, error, ...props }: Comun & ComponentProps<'select'>) {
  const id = useId()
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error}>
      <NativeSelect {...props} {...enlaces(id, error)} />
    </Envoltura>
  )
}
