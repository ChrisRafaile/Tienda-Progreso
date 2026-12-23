import { TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { importe, type LineaCompra } from '@/features/compras/facturas/tipos'

function detalle(linea: LineaCompra) {
  if (linea.alerta === 'sin_precio') return 'No tiene precio de venta.'

  return `Cuesta ${importe(linea.costo_soles)} y se vende a ${importe(linea.precio_venta)} con IGV: sin el IGV de la venta, se pierde.`
}

/** Lo que conviene corregir en el catálogo antes de vender esta mercadería. */
export function AvisosPrecio({ lineas }: { lineas: LineaCompra[] }) {
  const id = useId()
  // Un repuesto en dos líneas se nombra una vez.
  const conAlerta = [...new Map(lineas.filter((l) => l.alerta).map((l) => [l.repuesto.id, l])).values()]
  if (conAlerta.length === 0) return null

  return (
    <section aria-labelledby={id} className="rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm">
      <h2 id={id} className="flex items-center gap-2 font-semibold text-warning">
        <TriangleAlert aria-hidden className="size-5 shrink-0" />
        Revisa estos precios
      </h2>
      <ul className="mt-2 flex flex-col text-foreground">
        {conAlerta.map((linea) => (
          <li key={linea.repuesto.id} className="flex flex-col items-start">
            <Link to={`/catalogo/${linea.repuesto.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              {linea.repuesto.nombre}
            </Link>
            <p>{detalle(linea)}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
