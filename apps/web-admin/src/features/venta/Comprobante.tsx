import type { Cliente } from '@/features/clientes/tipos'
import { BOLETA_SIN_DATOS } from '@/features/venta/cuenta'
import { ElegirCliente } from '@/features/venta/ElegirCliente'
import type { Clase } from '@/features/venta/tipos'
import { Button } from '@/shared/ui/button'
import { Seccion } from '@/shared/ui/seccion'

const CLASES: [Clase, string][] = [
  ['boleta', 'Boleta'],
  ['factura', 'Factura'],
]

interface Props {
  total: number
  clase: Clase
  setClase: (clase: Clase) => void
  cliente: Cliente | undefined
  setCliente: (cliente: Cliente | undefined) => void
}

/** Son botones y no radios: con el foco en un campo, la lectura siguiente se perdería. */
export function Comprobante({ total, clase, setClase, cliente, setCliente }: Props) {
  return (
    <Seccion titulo="Comprobante">
      <div className="flex flex-col gap-3 p-4">
        <div role="group" aria-label="Tipo de comprobante" className="grid grid-cols-2 gap-2">
          {CLASES.map(([valor, nombre]) => (
            <Button
              key={valor}
              variant={clase === valor ? 'default' : 'outline'}
              aria-pressed={clase === valor}
              onClick={() => setClase(valor)}
            >
              {nombre}
            </Button>
          ))}
        </div>
        {clase === 'boleta' && total > BOLETA_SIN_DATOS && !cliente && (
          <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
            Las boletas de más de S/ 700 llevan los datos del comprador.
          </p>
        )}
        <ElegirCliente cliente={cliente} soloRuc={clase === 'factura'} onElegir={setCliente} />
      </div>
    </Seccion>
  )
}
