import type { ComponentProps } from 'react'
import { cn } from '@/shared/cn'

/* shadcn/ui · textarea. */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-20 w-full rounded-md border border-input bg-surface px-3 py-2 text-base aria-invalid:border-destructive md:text-sm',
        className,
      )}
      {...props}
    />
  )
}
