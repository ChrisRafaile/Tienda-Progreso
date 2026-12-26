import { dinero } from '@/features/catalogo/formato'
import type { Cifras as Datos } from '@/features/reportes/tipos'

/** El neto en grande y, a su lado, de dónde sale. */
export function Cifras({ datos }: { datos: Datos }) {
  const detalle = [
    { nombre: 'Ventas', valor: datos.ventas },
    { nombre: 'Vendido', valor: dinero(datos.total) },
    { nombre: 'Devuelto', valor: dinero(datos.devoluciones) },
  ]

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 p-4">
      <div>
        <p className="text-sm text-muted-foreground">Vendido neto</p>
        <p className="dato text-3xl font-semibold text-foreground">{dinero(datos.neto)}</p>
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {detalle.map(({ nombre, valor }) => (
          <div key={nombre}>
            <dt className="text-xs text-muted-foreground">{nombre}</dt>
            <dd className="dato text-base font-semibold text-foreground">{valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
