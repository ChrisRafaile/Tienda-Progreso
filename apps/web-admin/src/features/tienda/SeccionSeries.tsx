import { useCallback, useState } from 'react'
import { pedirSeries } from '@/features/tienda/api'
import { FormularioSeries } from '@/features/tienda/FormularioSeries'
import { type Ambiente, AMBIENTES } from '@/features/tienda/tipos'
import { mensajeDe } from '@/shared/api'
import { Selector } from '@/shared/ui/campo'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando series" className="grid gap-3 md:grid-cols-2">
      {[1, 2, 3, 4].map((n) => (
        <Skeleton key={n} className="h-28 rounded-md" />
      ))}
    </div>
  )
}

/** Cada ambiente numera por separado; `enUso` es con el que emite la API. */
export function SeccionSeries({ enUso }: { enUso: Ambiente }) {
  const [ambiente, setAmbiente] = useState(enUso)
  const consultar = useCallback(() => pedirSeries(ambiente), [ambiente])
  const { datos, error, cargando, recargar } = useConsulta(consultar)

  return (
    <section aria-labelledby="titulo-series" className="flex flex-col gap-4 rounded-lg border bg-surface p-5">
      <div className="border-b pb-3">
        <h2 id="titulo-series" className="font-semibold text-foreground">
          Series y numeración
        </h2>
        <p className="text-sm text-muted-foreground">
          Si ya emitiste con otro sistema, anota el último número: el siguiente comprobante sigue desde ahí.
        </p>
      </div>
      <div className="max-w-xs">
        <Selector etiqueta="Ambiente" value={ambiente} onChange={(e) => setAmbiente(e.target.value as Ambiente)}>
          {Object.entries(AMBIENTES).map(([valor, nombre]) => (
            <option key={valor} value={valor}>
              {nombre}
              {valor === enUso ? ' · en uso' : ''}
            </option>
          ))}
        </Selector>
      </div>
      {ambiente === 'produccion' && (
        <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
          Revisa estos números: con la primera emisión real quedan fijos.
        </p>
      )}
      {error ? (
        <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
      ) : cargando || !datos ? (
        <Cargando />
      ) : (
        <FormularioSeries key={ambiente} ambiente={ambiente} series={datos.series} alGuardar={recargar} />
      )}
    </section>
  )
}
