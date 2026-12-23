import { cn } from '@/shared/cn'

export function Esqueleto({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block h-4 animate-pulse rounded-md bg-elevated motion-reduce:animate-none', className)} />
}
