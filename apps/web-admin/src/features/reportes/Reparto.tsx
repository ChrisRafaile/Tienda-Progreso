import { dinero } from '@/features/catalogo/formato'
import { Barra, mayorDe } from '@/features/reportes/Barra'
import { cuantasVentas, type Resumen } from '@/features/reportes/tipos'
import { MEDIOS } from '@/features/venta/tipos'
import { Seccion } from '@/shared/ui/seccion'

interface Fila {
  clave: string | number
  nombre: string
  neto: string
  detalle?: string
}

function Lista({ titulo, filas }: { titulo: string; filas: Fila[] }) {
  const mayor = mayorDe(filas)

  return (
    <Seccion titulo={titulo}>
      <ul className="flex flex-col gap-3 p-4">
        {filas.map((f) => (
          <li key={f.clave}>
            <p className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-foreground">{f.nombre}</span>
              <span className="dato font-semibold whitespace-nowrap text-foreground">{dinero(f.neto)}</span>
            </p>
            <Barra monto={f.neto} mayor={mayor} />
            {f.detalle && <p className="dato mt-1 text-xs text-muted-foreground">{f.detalle}</p>}
          </li>
        ))}
      </ul>
    </Seccion>
  )
}

const devuelto = (monto: string) => (Number(monto) > 0 ? `Devuelto ${dinero(monto)}` : undefined)

/** Por dónde entró el dinero y quién vendió. */
export function Reparto({ resumen }: { resumen: Resumen }) {
  const medios = resumen.por_medio.map((m) => ({ clave: m.medio, nombre: MEDIOS[m.medio], neto: m.neto, detalle: devuelto(m.devuelto) }))
  const vendedores = resumen.por_vendedor.map((v) => ({
    clave: v.vendedor_id,
    nombre: v.nombre,
    neto: v.neto,
    detalle: [cuantasVentas(v.ventas), devuelto(v.devoluciones)].filter(Boolean).join(' · '),
  }))

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Lista titulo="Por medio de pago" filas={medios} />
      <Lista titulo="Por vendedor" filas={vendedores} />
    </div>
  )
}
