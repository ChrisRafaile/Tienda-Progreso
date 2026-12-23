import type { ComponentProps } from 'react'
import { cn } from '@/shared/cn'

/* shadcn/ui · skeleton. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      data-slot="skeleton"
      className={cn('h-4 animate-pulse rounded-md bg-elevated motion-reduce:animate-none', className)}
      {...props}
    />
  )
}
