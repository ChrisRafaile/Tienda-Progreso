import { Link } from 'react-router'
import { dinero } from '@/features/catalogo/formato'
import { Archivos } from '@/features/comprobantes/Archivos'
import { type Comprobante, ESTADOS, TIPOS } from '@/features/comprobantes/tipos'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Comprobante', 'Cliente', 'Estado SUNAT', 'Total', 'Archivos']
const CIFRAS = 3

const TONOS = {
  pendiente: 'text-warning',
  enviado: 'text-warning',
  observado: 'text-warning',
  rechazado: 'text-destructive',
  aceptado: 'text-success',
  baja: 'text-muted-foreground',
}

function Estado({ comprobante: c }: { comprobante: Comprobante }) {
  // Lo aceptado no necesita explicación.
  const motivo = c.estado_sunat === 'aceptado' ? '' : [c.codigo, c.detalle].filter(Boolean).join(' · ')

  return (
    <>
      <span className={cn('font-semibold', TONOS[c.estado_sunat])}>{ESTADOS[c.estado_sunat]}</span>
      {motivo && <span className="block max-w-64 text-xs break-words text-muted-foreground">{motivo}</span>}
      {c.reemplazada_por && <span className="block text-xs text-muted-foreground">Reemplazada por {c.reemplazada_por}</span>}
      {c.venta_anulada && <span className="block text-xs text-muted-foreground">Venta anulada</span>}
    </>
  )
}

function Fila({ comprobante: c, enlazar }: { comprobante: Comprobante; enlazar: boolean }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'sm:py-2 lg:h-auto lg:py-2 max-sm:col-start-1 max-sm:row-start-1')}>
        <span className="dato block font-semibold whitespace-nowrap text-foreground">
          {c.serie}-{c.numero}
        </span>
        <span className="dato block text-xs text-muted-foreground">{TIPOS[c.tipo]}</span>
        <span className="dato block text-xs whitespace-nowrap text-muted-foreground">{fechaHora(c.fecha)}</span>
        {c.modifica && <span className="dato block text-xs text-muted-foreground">Modifica {c.modifica}</span>}
        {c.reemplaza && <span className="dato block text-xs text-muted-foreground">Reemplaza a {c.reemplaza}</span>}
        {enlazar && (
          <Link to={`/ventas/${c.venta_id}`} className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">
            Venta n.° {c.venta_id}
          </Link>
        )}
      </td>
      <td className={cn(CELDA, 'max-sm:col-span-2')}>
        {c.cliente}
        {c.documento && <span className="dato block text-xs text-muted-foreground">{c.documento}</span>}
      </td>
      <td className={cn(CELDA, 'max-sm:col-span-2')}>
        <Estado comprobante={c} />
      </td>
      <td className={cn(CELDA, NUMERO, 'dato font-semibold whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1')}>{dinero(c.total)}</td>
      <td className={cn(CELDA, 'sm:py-2 lg:h-auto lg:py-2 max-sm:col-span-2')}>
        <Archivos comprobante={c} />
      </td>
    </tr>
  )
}

export function TablaComprobantes({ comprobantes, enlazar }: { comprobantes: Comprobante[]; enlazar: boolean }) {
  return (
    <Tabla columnas={COLUMNAS} cifrasDesde={CIFRAS}>
      {comprobantes.map((c) => (
        <Fila key={c.id} comprobante={c} enlazar={enlazar} />
      ))}
    </Tabla>
  )
}

export function ComprobantesCargando() {
  return <TablaCargando etiqueta="Cargando comprobantes" columnas={COLUMNAS} anchos={['w-32', 'w-40', 'w-24', 'w-20', 'w-40']} />
}
