import type { Ref } from 'react'
import { cantidad } from '@/features/catalogo/formato'
import { Estado } from '@/features/compras/facturas/Estado'
import { type Compra, importe, nombreDocumento } from '@/features/compras/facturas/tipos'
import { fechaCorta } from '@/shared/fecha'

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{nombre}</dt>
      <dd className="dato text-sm text-foreground">{valor}</dd>
    </div>
  )
}

export function Cabecera({ compra: c, tituloRef }: { compra: Compra; tituloRef: Ref<HTMLHeadingElement> }) {
  return (
    <div className="flex flex-col gap-3 border-b pb-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 ref={tituloRef} tabIndex={-1} className="text-xl font-semibold tracking-tight text-foreground">
          {nombreDocumento(c)}
        </h1>
        <Estado estado={c.estado} />
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <Dato nombre="Proveedor" valor={c.proveedor.nombre} />
        <Dato nombre="Emisión" valor={fechaCorta(c.fecha_emision)} />
        <Dato nombre="Moneda" valor={c.moneda === 'USD' ? `Dólares a ${cantidad(c.tipo_cambio)}` : 'Soles'} />
        {/* Solo en la factura se elige: en los demás no hay IGV que separar. */}
        {c.tipo_documento === '01' && <Dato nombre="Precios digitados" valor={c.precios_con_igv ? 'Con IGV' : 'Sin IGV'} />}
      </dl>
    </div>
  )
}

export function Totales({ compra: c }: { compra: Compra }) {
  const total = 'border-t pt-1 font-semibold text-foreground'

  return (
    <dl className="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-y-1 rounded-lg border bg-surface p-4 text-sm">
      <dt className="text-muted-foreground">Subtotal</dt>
      <dd className="dato text-right text-foreground">{importe(c.subtotal, c.moneda)}</dd>
      <dt className="text-muted-foreground">IGV</dt>
      <dd className="dato text-right text-foreground">{importe(c.igv, c.moneda)}</dd>
      <dt className={total}>Total</dt>
      <dd className={`dato pl-6 text-right ${total}`}>{importe(c.total, c.moneda)}</dd>
    </dl>
  )
}
