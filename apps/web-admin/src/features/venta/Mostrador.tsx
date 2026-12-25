import { Plus } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { LectorRepuesto } from '@/features/catalogo/LectorRepuesto'
import type { Repuesto } from '@/features/catalogo/tipos'
import type { Cliente } from '@/features/clientes/tipos'
import { Cobro } from '@/features/venta/Cobro'
import { Comprobante } from '@/features/venta/Comprobante'
import { cuentaLinea } from '@/features/venta/cuenta'
import { FilaVenta } from '@/features/venta/FilaVenta'
import type { Clase, VentaCobrada } from '@/features/venta/tipos'
import { useCarrito } from '@/features/venta/useCarrito'
import { useLecturaAlBuscador } from '@/features/venta/useLecturaAlBuscador'
import { VentaHecha } from '@/features/venta/VentaHecha'
import { Seccion } from '@/shared/ui/seccion'

/** Qué se emite y a nombre de quién: se elige antes de cobrar y vuelve a boleta con cada venta. */
function useComprador() {
  const [clase, setClase] = useState<Clase>('boleta')
  const [cliente, setCliente] = useState<Cliente>()

  function limpiar() {
    setClase('boleta')
    setCliente(undefined)
  }

  return { clase, setClase, cliente, setCliente, limpiar }
}

function useMostrador(esAdmin: boolean) {
  const carrito = useCarrito()
  const comprador = useComprador()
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
    comprador.limpiar()
    volver()
  }

  return { carrito, comprador, hecha, numero, raiz, total, bloqueo, agregar, cobrada, volver, alPago: () => enfocar('[name=efectivo]') }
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
  const { carrito, comprador, hecha, numero, raiz, total, bloqueo, agregar, cobrada, volver, alPago } = useMostrador(esAdmin)

  /** Lo rechazado se vuelve a mirar: pudo cambiar el precio o el stock. */
  function rechazar(porRepuesto: Record<number, string>) {
    carrito.rechazar(porRepuesto)
    Object.keys(porRepuesto).forEach((id) => void carrito.refrescar(Number(id)))
  }

  return (
    <div ref={raiz} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        {hecha && <VentaHecha key={hecha.venta.id} {...hecha} />}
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
      <div className="flex min-w-0 flex-col gap-4">
        {carrito.lineas.length > 0 && <Comprobante key={numero} total={total} {...comprador} />}
        <Seccion titulo="Cobro">
          {carrito.lineas.length > 0 ? (
            <Cobro
              key={numero}
              lineas={carrito.lineas}
              total={total}
              bloqueo={bloqueo}
              clase={comprador.clase}
              cliente={comprador.cliente}
              onCobrada={cobrada}
              onRechazo={rechazar}
            />
          ) : (
            <p className="p-4 text-sm text-muted-foreground">Lee o busca un repuesto para empezar.</p>
          )}
        </Seccion>
      </div>
    </div>
  )
}
