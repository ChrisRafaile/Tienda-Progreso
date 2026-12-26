import { dinero } from '@/features/catalogo/formato'
import type { Margen } from '@/features/reportes/tipos'

/** El margen en grande y de dónde sale; lo vendido sin costo, aparte para no inflarlo. */
export function CifrasMargen({ datos }: { datos: Margen }) {
  const detalle = [
    { nombre: 'Vendido', valor: datos.venta },
    { nombre: 'Con costo conocido', valor: datos.venta_con_costo },
    { nombre: 'Costo', valor: datos.costo },
  ]

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 p-4">
        <div>
          <p className="text-sm text-muted-foreground">Margen sin IGV</p>
          <p className="dato text-3xl font-semibold text-foreground">{datos.margen === null ? 'Sin costo conocido' : dinero(datos.margen)}</p>
          {datos.porcentaje !== null && <p className="dato text-sm text-muted-foreground">{datos.porcentaje} % de lo vendido con costo</p>}
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          {detalle.map(({ nombre, valor }) => (
            <div key={nombre}>
              <dt className="text-xs text-muted-foreground">{nombre}</dt>
              <dd className="dato text-base font-semibold text-foreground">{dinero(valor)}</dd>
            </div>
          ))}
        </dl>
      </div>
      {Number(datos.sin_costo) > 0 && (
        <p className="border-t bg-warning-soft px-4 py-3 text-sm font-semibold text-warning">
          {dinero(datos.sin_costo)} vendidos sin costo conocido no entran en el margen.
        </p>
      )}
    </>
  )
}
