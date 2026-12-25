import { dinero } from '@/features/catalogo/formato'
import { cn } from '@/shared/cn'

/** Lo contado contra lo que debía haber. La palabra dice lo mismo que el color. */
export function Diferencia({ valor, className }: { valor: string; className?: string }) {
  const monto = Number(valor)
  const clase = monto === 0 ? 'text-success' : monto < 0 ? 'text-destructive' : 'text-warning'
  const texto = monto === 0 ? 'Cuadra' : `${monto < 0 ? 'Falta' : 'Sobra'} ${dinero(valor.replace('-', ''))}`

  return <span className={cn('dato font-semibold whitespace-nowrap', clase, className)}>{texto}</span>
}
