import type { ComponentProps } from 'react'
import { cn } from '@/shared/cn'

/* shadcn/ui · label, sobre el elemento nativo. */
export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label data-slot="label" className={cn('text-sm font-semibold select-none', className)} {...props} />
}
