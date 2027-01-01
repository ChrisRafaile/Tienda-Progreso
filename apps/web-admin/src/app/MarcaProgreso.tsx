import { cn } from '@/shared/cn'
import { Monograma, Nombre } from '@/shared/ui/logo'

/** La marca en cabeceras: el nombre del letrero o, donde no cabe, su monograma. */
export function MarcaProgreso({ compacta = false, className }: { compacta?: boolean; className?: string }) {
  return (
    <span className={cn('flex shrink-0 items-center select-none', className)}>
      {compacta ? <Monograma className="size-9" /> : <Nombre className="h-9 w-auto" />}
    </span>
  )
}
