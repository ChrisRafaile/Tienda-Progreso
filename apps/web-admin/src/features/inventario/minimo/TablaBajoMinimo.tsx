import { Link } from 'react-router'
import { cantidad } from '@/features/catalogo/formato'
import type { BajoMinimo } from '@/features/inventario/minimo/tipos'
import { cn } from '@/shared/cn'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Repuesto', 'Marca', 'SKU', 'Anaquel', 'Stock', 'Mínimo', 'Falta']
const CIFRAS = 4
/** En la tarjeta del teléfono cada cifra lleva su nombre delante. */
const CIFRA = 'dato whitespace-nowrap max-sm:before:mr-1'

/** En milésimas, para que la resta no arrastre decimales de más. Justo en el mínimo no falta nada. */
function falta(r: BajoMinimo) {
  const milesimas = Math.round(Number(r.stock_minimo) * 1000) - Math.round(Number(r.stock_actual) * 1000)

  return milesimas === 0 ? '—' : cantidad((milesimas / 1000).toFixed(3))
}

function Fila({ repuesto: r }: { repuesto: BajoMinimo }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-span-2')}>
        <span className="flex flex-wrap items-center gap-2">
          <Link
            to={`/catalogo/${r.id}`}
            data-parada
            className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
          >
            {r.nombre}
          </Link>
          {Number(r.stock_actual) === 0 && (
            <span className="rounded-md border border-warning/30 bg-warning-soft px-1.5 text-xs font-semibold text-warning">Agotado</span>
          )}
        </span>
      </td>
      <td className={cn(CELDA, 'text-muted-foreground')}>{r.marca}</td>
      <td className={cn(CELDA, 'dato whitespace-nowrap text-muted-foreground max-sm:text-right')}>{r.sku}</td>
      <td className={cn(CELDA, "dato whitespace-nowrap max-sm:before:content-['Anaquel_']")}>{r.ubicacion ?? '—'}</td>
      <td className={cn(CELDA, NUMERO, CIFRA, "max-sm:before:content-['Stock']")}>{cantidad(r.stock_actual)}</td>
      <td className={cn(CELDA, NUMERO, CIFRA, "max-sm:text-left max-sm:before:content-['Mín.']")}>{cantidad(r.stock_minimo)}</td>
      <td className={cn(CELDA, NUMERO, CIFRA, "font-semibold text-warning max-sm:before:content-['Falta']")}>{falta(r)}</td>
    </tr>
  )
}

export function TablaBajoMinimo({ repuestos }: { repuestos: BajoMinimo[] }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {repuestos.map((r) => (
        <Fila key={r.id} repuesto={r} />
      ))}
    </Tabla>
  )
}

export function BajoMinimoCargando() {
  return <TablaCargando etiqueta="Cargando stock mínimo" columnas={COLUMNAS} anchos={['w-44', 'w-20', 'w-24', 'w-12', 'w-8', 'w-8', 'w-8']} />
}
