import { type ComponentProps, type ReactNode, useId } from 'react'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { NativeSelect } from '@/shared/ui/native-select'
import { Textarea } from '@/shared/ui/textarea'

interface Comun {
  etiqueta: string
  error?: string | undefined
  ayuda?: string | undefined
}

/** Etiqueta, control y error enlazados para lectores de pantalla. */
function Envoltura({ id, etiqueta, error, ayuda, children }: Comun & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
      {ayuda && (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

const enlaces = (id: string, error?: string, ayuda?: string) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
})

export function Campo({ etiqueta, error, ayuda, ...props }: Comun & ComponentProps<'input'>) {
  const id = useId()
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <Input {...props} {...enlaces(id, error, ayuda)} />
    </Envoltura>
  )
}

export function Selector({ etiqueta, error, ayuda, ...props }: Comun & ComponentProps<'select'>) {
  const id = useId()
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <NativeSelect {...props} {...enlaces(id, error, ayuda)} />
    </Envoltura>
  )
}

export function CampoTexto({ etiqueta, error, ...props }: Comun & ComponentProps<'textarea'>) {
  const id = useId()
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error}>
      <Textarea {...props} {...enlaces(id, error)} />
    </Envoltura>
  )
}
