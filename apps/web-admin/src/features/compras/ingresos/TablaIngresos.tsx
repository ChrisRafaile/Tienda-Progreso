import { Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { cantidad } from '@/features/catalogo/formato'
import { FormularioAnulacion } from '@/features/compras/ingresos/FormularioAnulacion'
import type { Ingreso } from '@/features/compras/tipos'
import { cn } from '@/shared/cn'
import { fechaHora } from '@/shared/fecha'
import { Button } from '@/shared/ui/button'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'

const COLUMNAS = ['Repuesto', 'Motivo', 'Ingresó', 'Fecha', 'Cantidad']
const CIFRAS = 4

/** Quien no puede anular no recibe `boton`. */
interface PropsFila {
  ingreso: Ingreso
  boton?: { abierto: boolean; enfocar: boolean; alternar: () => void }
}

function Anular({ ingreso, boton }: Required<PropsFila>) {
  const ref = useRef<HTMLButtonElement>(null)

  // Al cerrarse el formulario, el foco vuelve a quien lo abrió.
  useEffect(() => {
    if (boton.enfocar) ref.current?.focus()
  }, [boton.enfocar])

  return (
    <td className={cn(CELDA, 'text-right lg:py-1 max-sm:col-span-2 max-sm:pt-2')}>
      <Button
        ref={ref}
        variant="outline"
        // Por encima del enlace que cubre la tarjeta.
        className="relative z-10"
        aria-label={`Anular ingreso de ${ingreso.repuesto.nombre} (${cantidad(ingreso.cantidad)})`}
        aria-expanded={boton.abierto}
        onClick={boton.alternar}
      >
        <Undo2 aria-hidden className="size-4" />
        Anular
      </Button>
    </td>
  )
}

function Fila({ ingreso, boton }: PropsFila) {
  const { repuesto: r } = ingreso

  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-start-1 max-sm:row-start-1 lg:py-1')}>
        <Link
          to={`/catalogo/${r.id}`}
          data-parada
          className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline max-sm:after:absolute max-sm:after:inset-0"
        >
          {r.nombre}
        </Link>
        <span className="dato block text-xs text-muted-foreground">{r.sku}</span>
      </td>
      <td className={cn(CELDA, 'break-words max-sm:col-span-2')}>{ingreso.motivo}</td>
      <td className={cn(CELDA, 'text-muted-foreground max-sm:col-start-1 max-sm:text-xs')}>{ingreso.usuario}</td>
      <td className={cn(CELDA, 'dato whitespace-nowrap text-muted-foreground max-sm:col-start-2 max-sm:text-right max-sm:text-xs')}>
        {fechaHora(ingreso.fecha)}
      </td>
      <td className={cn(CELDA, NUMERO, 'dato font-semibold whitespace-nowrap max-sm:col-start-2 max-sm:row-start-1')}>
        {cantidad(ingreso.cantidad)}
      </td>
      {boton && <Anular ingreso={ingreso} boton={boton} />}
    </tr>
  )
}

interface Props {
  ingresos: Ingreso[]
  puedeAnular: boolean
  onAnulado: () => void
  /** Al cerrar sin anular se relee: otra persona pudo haberlo facturado. */
  onCancelar: () => void
}

export function TablaIngresos({ ingresos, puedeAnular, onAnulado, onCancelar }: Props) {
  const [abierto, setAbierto] = useState<number>()
  const [cerrado, setCerrado] = useState<number>()
  const columnas = puedeAnular ? [...COLUMNAS, 'Acción'] : COLUMNAS

  function abrir(id: number) {
    setAbierto(id)
    setCerrado(undefined)
  }

  function cerrar(id: number) {
    setAbierto(undefined)
    setCerrado(id)
  }

  return (
    <Tabla columnas={columnas} cifrasDesde={CIFRAS}>
      {ingresos.flatMap((ingreso) => {
        const { id } = ingreso
        const boton = {
          abierto: abierto === id,
          enfocar: cerrado === id,
          alternar: () => (abierto === id ? cerrar(id) : abrir(id)),
        }
        const fila = <Fila key={id} ingreso={ingreso} {...(puedeAnular && { boton })} />
        if (abierto !== id) return [fila]

        function cancelar() {
          cerrar(id)
          onCancelar()
        }

        return [
          fila,
          <tr key={`anular-${id}`} className="border-t bg-canvas/50 max-sm:block">
            <td colSpan={columnas.length} className="p-3 max-sm:block">
              <FormularioAnulacion ingreso={ingreso} onAnulado={onAnulado} onCancelar={cancelar} />
            </td>
          </tr>,
        ]
      })}
    </Tabla>
  )
}

export function IngresosCargando() {
  return <TablaCargando etiqueta="Cargando ingresos" columnas={COLUMNAS} anchos={['w-44', 'w-48', 'w-24', 'w-28', 'w-8']} />
}
