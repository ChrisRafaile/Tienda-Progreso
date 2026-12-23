import { CircleCheck, Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { AnadirEquivalente } from '@/features/catalogo/equivalencias/AnadirEquivalente'
import { ListaEquivalentes } from '@/features/catalogo/equivalencias/ListaEquivalentes'
import { useEquivalencias } from '@/features/catalogo/equivalencias/useEquivalencias'
import { hayStock } from '@/features/catalogo/formato'
import type { Repuesto } from '@/features/catalogo/tipos'
import { mensajeDe } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando equivalencias" className="flex flex-col gap-2">
      {[1, 2].map((n) => (
        <Skeleton key={n} className="h-10" />
      ))}
    </div>
  )
}

/** Lo que se le ofrece al cliente cuando no queda el que pidió. */
function AvisoSustitutos({ repuesto, equivalentes }: { repuesto: Repuesto; equivalentes: Repuesto[] }) {
  const disponibles = equivalentes.filter((r) => r.activo && hayStock(r.stock_actual)).length
  if (hayStock(repuesto.stock_actual) || disponibles === 0) return null

  return (
    <p className="flex gap-2 rounded-lg border bg-success-soft p-3 text-sm text-success">
      <CircleCheck aria-hidden className="size-5 shrink-0" />
      {`Este repuesto no tiene stock. Sustitutos con stock: ${disponibles}.`}
    </p>
  )
}

export function Equivalencias({ repuesto, editor }: { repuesto: Repuesto; editor: boolean }) {
  const { datos, error, recargar, ocupado, enlazar, quitar } = useEquivalencias(repuesto.id)
  const [anadiendo, setAnadiendo] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)

  function quitarYSeguir(otro: Repuesto) {
    // La fila desaparece: sin esto, el foco vuelve al inicio de la página.
    titulo.current?.focus()
    quitar(otro)
  }

  return (
    <section aria-labelledby="titulo-equivalencias" className="flex flex-col gap-3 rounded-lg border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-equivalencias" ref={titulo} tabIndex={-1} className="text-base font-semibold">
          Equivalencias
        </h2>
        {editor && datos && (
          <Button variant="outline" onClick={() => setAnadiendo(!anadiendo)}>
            {anadiendo ? <X aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
            {anadiendo ? 'Cerrar' : 'Añadir equivalente'}
          </Button>
        )}
      </div>
      {error ? <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} /> : !datos && <Cargando />}
      {datos && (
        <>
          <AvisoSustitutos repuesto={repuesto} equivalentes={datos.equivalentes} />
          <ListaEquivalentes equivalentes={datos.equivalentes} quitar={editor ? quitarYSeguir : undefined} ocupado={ocupado} />
          {anadiendo && <AnadirEquivalente repuestoId={repuesto.id} enlazados={datos.equivalentes.map((r) => r.id)} ocupado={ocupado} enlazar={enlazar} />}
        </>
      )}
    </section>
  )
}
