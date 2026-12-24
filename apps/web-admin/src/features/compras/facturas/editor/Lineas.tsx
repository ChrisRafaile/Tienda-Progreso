import { Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { LectorRepuesto } from '@/features/catalogo/LectorRepuesto'
import type { Linea } from '@/features/compras/facturas/editor/datos'
import type { Moneda, RepuestoDeLinea } from '@/features/compras/facturas/tipos'
import { enterAlSiguiente } from '@/shared/enterAlSiguiente'
import { Button } from '@/shared/ui/button'
import { Campo } from '@/shared/ui/campo'

interface Props {
  lineas: Linea[]
  cambiar: (actualizar: (lineas: Linea[]) => Linea[]) => void
  moneda: Moneda
  /** « (sin IGV)», « (con IGV)» o nada. */
  igv: string
  errores: Record<string, string>
}

interface PropsFila {
  linea: Linea
  indice: number
  moneda: Moneda
  igv: string
  errores: Record<string, string>
  editar: (cambios: Partial<Linea>) => void
  quitar: () => void
}

function Fila({ linea, indice, moneda, igv, errores, editar, quitar }: PropsFila) {
  const { nombre, sku } = linea.repuesto
  const error = (campo: string) => errores[`lineas.${indice}.${campo}`]

  // En móvil la etiqueta del precio ocupa dos líneas: las dos reservan ese alto.
  return (
    <li className="grid grid-cols-2 items-start gap-3 py-3 max-sm:[&_label]:flex max-sm:[&_label]:min-h-10 max-sm:[&_label]:items-end sm:grid-cols-[1fr_7rem_13rem_auto]">
      <p className="text-sm max-sm:col-span-2 sm:self-center">
        <span className="block font-semibold text-foreground">{nombre}</span>
        <span className="dato block text-xs text-muted-foreground">{sku}</span>
        {error('repuesto_id') && <span className="block text-destructive">{error('repuesto_id')}</span>}
      </p>
      <Campo
        etiqueta="Cantidad"
        aria-label={`Cantidad de ${nombre}`}
        inputMode="decimal"
        autoComplete="off"
        className="dato"
        value={linea.cantidad}
        onChange={(e) => editar({ cantidad: e.target.value })}
        error={error('cantidad')}
      />
      <Campo
        etiqueta={`Precio unit. (${moneda === 'USD' ? 'US$' : 'S/'})${igv}`}
        aria-label={`Precio unitario de ${nombre}${igv}`}
        inputMode="decimal"
        autoComplete="off"
        className="dato"
        value={linea.precio}
        onChange={(e) => editar({ precio: e.target.value })}
        error={error('precio_unitario')}
      />
      <Button variant="ghost" className="max-sm:col-span-2 max-sm:justify-self-start sm:mt-6" aria-label={`Quitar ${nombre}`} onClick={quitar}>
        <Trash2 aria-hidden className="size-4" />
        <span className="sm:sr-only">Quitar</span>
      </Button>
    </li>
  )
}

export function Lineas({ lineas, cambiar, moneda, igv, errores }: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const [aviso, setAviso] = useState('')
  const enfocarBuscador = () => contenedor.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus()

  function agregar({ id, sku, nombre, unidad_medida }: RepuestoDeLinea) {
    const repetido = lineas.some((l) => l.repuesto.id === id)
    setAviso(repetido ? `${nombre} ya está en la compra.` : `${nombre} agregado: falta cantidad y precio.`)
    cambiar((actuales) =>
      actuales.some((l) => l.repuesto.id === id)
        ? actuales
        : [...actuales, { repuesto: { id, sku, nombre, unidad_medida }, cantidad: '', precio: '' }],
    )
  }

  function quitar(id: number) {
    setAviso('')
    enfocarBuscador()
    cambiar((actuales) => actuales.filter((l) => l.repuesto.id !== id))
  }

  return (
    <div ref={contenedor} className="flex flex-col gap-2 p-4">
      {/* Agregar no guarda nada: el lector puede seguir leyendo. */}
      <LectorRepuesto etiqueta="Buscar repuesto para agregar" region="Agregar repuesto" verbo="Agregar" Icono={Plus} elegir={agregar} autoFocus={false} />
      <p role="status" className="text-sm text-muted-foreground">{aviso}</p>
      {errores.lineas && <p className="text-sm text-destructive">{errores.lineas}</p>}
      {lineas.length > 0 && (
        <ul className="divide-y border-t" onKeyDown={(e) => enterAlSiguiente(e, enfocarBuscador)}>
          {lineas.map((linea, indice) => (
            <Fila
              key={linea.repuesto.id}
              linea={linea}
              indice={indice}
              moneda={moneda}
              igv={igv}
              errores={errores}
              editar={(cambios) => cambiar((actuales) => actuales.map((l, i) => (i === indice ? { ...l, ...cambios } : l)))}
              quitar={() => quitar(linea.repuesto.id)}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
