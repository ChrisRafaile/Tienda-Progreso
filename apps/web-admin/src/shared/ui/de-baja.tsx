import { CircleSlash } from 'lucide-react'

export function DeBaja() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-muted-foreground">
      <CircleSlash aria-hidden className="size-3.5 shrink-0" />
      De baja
    </span>
  )
}
