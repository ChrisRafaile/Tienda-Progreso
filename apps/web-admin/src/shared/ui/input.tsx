import type { ComponentProps } from 'react'
import { cn } from '@/shared/cn'

/* shadcn/ui · input. */
export function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'min-h-11 w-full min-w-0 rounded-md border border-input bg-surface px-3 py-1 text-base text-foreground placeholder:text-muted-foreground transition-colors duration-150 hover:border-ring motion-reduce:transition-none disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-70 aria-invalid:border-destructive md:text-sm',
        className,
      )}
      {...props}
    />
  )
}
