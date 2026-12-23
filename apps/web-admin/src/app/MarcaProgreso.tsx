import { cn } from '@/shared/cn'

/** Monograma técnico de Progreso vestido únicamente con tokens semánticos. */
export function MarcaProgreso({ compacta = false, className }: { compacta?: boolean; className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5 select-none', className)}>
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-md bg-primary font-mono text-sm font-bold text-primary-foreground"
      >
        P
      </span>
      {!compacta && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="truncate text-base font-semibold tracking-tight text-foreground">Progreso</span>
          <span className="dato mt-0.5 truncate text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Repuestos
          </span>
        </span>
      )}
    </span>
  )
}
