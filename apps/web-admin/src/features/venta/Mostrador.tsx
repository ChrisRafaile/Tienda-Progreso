import { CircleCheck, Plus } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { LectorRepuesto } from '@/features/catalogo/LectorRepuesto'
import { dinero } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { Cobro } from '@/features/venta/Cobro'
import { cuentaLinea } from '@/features/venta/cuenta'
import { FilaVenta } from '@/features/venta/FilaVenta'
import type { VentaCobrada } from '@/features/venta/tipos'
import { useCarrito } from '@/features/venta/useCarrito'
import { useLecturaAlBuscador } from '@/features/venta/useLecturaAlBuscador'
import { Seccion } from '@/shared/ui/seccion'

function VentaHecha({ venta, vuelto }: VentaCobrada) {
  return (
    <div ref={(nodo) => nodo?.scrollIntoView?.({ block: 'nearest' })} role="status" className="flex scroll-mt-20 flex-col gap-1 rounded-lg border border-success bg-surface p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <CircleCheck aria-hidden className="size-4 text-success" />
        {`Venta n.° ${venta.id} cobrada: ${dinero(venta.total)}`}
      </p>
      <p className="dato text-3xl font-semibold text-success">{Number(vuelto) > 0 ? `Vuelto ${dinero(vuelto)}` : 'Sin vuelto'}</p>
    </div>
  )
}

function useMostrador(esAdmin: boolean) {
  const carrito = useCarrito()
  const [hecha, setHecha] = useState<VentaCobrada>()
  const [numero, setNumero] = useState(0)
  const raiz = useRef<HTMLDivElement>(null)
  const enfocar = (selector: string) => raiz.current?.querySelector<HTMLInputElement>(selector)?.focus()
  const alBuscador = useCallback(() => raiz.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus(), [])
  useLecturaAlBuscador(alBuscador)
  // En pantallas táctiles no se enfoca solo: el teclado taparía el vuelto. El lector igual entra.
  const volver = () => {
    if (!window.matchMedia?.('(pointer: coarse)').matches) alBuscador()
  }

  const cuentas = carrito.lineas.map((l) => cuentaLinea(l, esAdmin))
  const total = cuentas.reduce((suma, c) => suma + c.total, 0)
  let bloqueo: string | undefined
  if (cuentas.some((c) => c.errorCantidad || c.errorRebaja)) bloqueo = 'Revisa las líneas marcadas antes de cobrar.'
  else if (total === 0) bloqueo = 'El total no puede quedar en cero.'

  function agregar(repuesto: Repuesto) {
    setHecha(undefined)
    carrito.agregar(repuesto)
  }

  function cobrada(venta: VentaCobrada) {
    setHecha(venta)
    setNumero((n) => n + 1)
    carrito.vaciar()
    volver()
  }

  return { carrito, hecha, numero, raiz, total, bloqueo, agregar, cobrada, volver, alPago: () => enfocar('[name=efectivo]') }
}

function Lineas({ carrito, esAdmin, volver }: { carrito: ReturnType<typeof useCarrito>; esAdmin: boolean; volver: () => void }) {
  const { lineas, rechazos, editar, quitar, refrescar } = carrito

  return (
    <ul className="divide-y border-t">
      {lineas.map((linea) => (
        <FilaVenta
          key={linea.id}
          linea={linea}
          esAdmin={esAdmin}
          rechazo={rechazos[linea.id]}
          editar={(cambios) => editar(linea.id, cambios)}
          quitar={() => {
            volver()
            quitar(linea.id)
          }}
          refrescar={() => void refrescar(linea.id)}
          volver={volver}
        />
      ))}
    </ul>
  )
}

export function Mostrador({ esAdmin }: { esAdmin: boolean }) {
  const { carrito, hecha, numero, raiz, total, bloqueo, agregar, cobrada, volver, alPago } = useMostrador(esAdmin)

  /** Lo rechazado se vuelve a mirar: pudo cambiar el precio o el stock. */
  function rechazar(porRepuesto: Record<number, string>) {
    carrito.rechazar(porRepuesto)
    Object.keys(porRepuesto).forEach((id) => void carrito.refrescar(Number(id)))
  }

  return (
    <div ref={raiz} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        {hecha && <VentaHecha {...hecha} />}
        <Seccion titulo="Repuestos">
          <div className="flex flex-col gap-2 p-4">
            <LectorRepuesto
              etiqueta="Buscar repuesto para vender"
              region="Agregar a la venta"
              verbo="Agregar"
              Icono={Plus}
              elegir={agregar}
              alVacio={alPago}
            />
            <p role="status" className="text-sm text-muted-foreground">
              {carrito.aviso}
            </p>
            {carrito.lineas.length > 0 && <Lineas carrito={carrito} esAdmin={esAdmin} volver={volver} />}
          </div>
        </Seccion>
      </div>
      <Seccion titulo="Cobro">
        {carrito.lineas.length > 0 ? (
          <Cobro key={numero} lineas={carrito.lineas} total={total} bloqueo={bloqueo} onCobrada={cobrada} onRechazo={rechazar} />
        ) : (
          <p className="p-4 text-sm text-muted-foreground">Lee o busca un repuesto para empezar.</p>
        )}
      </Seccion>
    </div>
  )
}
