import { cantidad, dinero } from '@/features/catalogo/formato'
import type { FilaVendida } from '@/features/reportes/tipos'
import { cn } from '@/shared/cn'
import { CELDA, FIJA, FILA, NUMERO, Tabla } from '@/shared/ui/tabla'

/** El margen va junto a las unidades: en tableta angosta es lo que se ve sin deslizar. */
export const COLUMNAS = (primera: string) => [primera, 'Unidades', 'Margen', 'Venta sin IGV', 'Costo']

/** En la tarjeta del móvil no hay encabezado: cada cifra lleva su nombre. */
const ROTULO = 'text-xs text-muted-foreground sm:hidden'
/** El nombre lleva su SKU y el margen su porcentaje: dos renglones necesitan aire. */
const CIFRA = cn(CELDA, NUMERO, 'dato whitespace-nowrap max-sm:col-span-2 max-sm:flex max-sm:justify-between lg:py-1 sm:max-md:px-2')
/** En tableta angosta los avisos se parten en dos renglones para no empujar la columna. */
const AVISO = 'text-warning sm:max-md:inline-block sm:max-md:w-24 sm:max-md:whitespace-normal'

function Renglon({ fila }: { fila: FilaVendida }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-span-2 lg:py-1 sm:max-md:px-2')}>
        <span className="block font-semibold text-foreground sm:max-md:w-32 md:max-lg:w-52">{fila.nombre}</span>
        {fila.sku && <span className="dato block text-xs text-muted-foreground">{fila.sku}</span>}
      </td>
      <td className={CIFRA}>
        <span className={ROTULO}>Unidades</span>
        {cantidad(fila.unidades)}
      </td>
      <td className={CIFRA}>
        <span className={ROTULO}>Margen</span>
        <span className="text-right">
          {fila.margen === null ? (
            <span className={AVISO}>Sin costo conocido</span>
          ) : (
            <>
              <span className="font-semibold text-foreground">{dinero(fila.margen)}</span>
              {fila.porcentaje !== null && <span className="block text-xs text-muted-foreground">{fila.porcentaje} %</span>}
              {Number(fila.sin_costo) > 0 && <span className={cn('ml-auto block text-xs', AVISO)}>{dinero(fila.sin_costo)} sin costo</span>}
            </>
          )}
        </span>
      </td>
      <td className={CIFRA}>
        <span className={ROTULO}>Venta sin IGV</span>
        {dinero(fila.venta)}
      </td>
      <td className={CIFRA}>
        <span className={ROTULO}>Costo</span>
        {dinero(fila.costo)}
      </td>
    </tr>
  )
}

export function TablaVendidos({ primera, filas }: { primera: string; filas: FilaVendida[] }) {
  return (
    <Tabla columnas={COLUMNAS(primera)} cifrasDesde={1}>
      {filas.map((fila) => (
        <Renglon key={fila.id ?? 'sin'} fila={fila} />
      ))}
    </Tabla>
  )
}
