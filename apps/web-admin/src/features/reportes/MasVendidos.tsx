import { useCallback } from 'react'
import { masVendidos } from '@/features/reportes/api'
import { COLUMNAS, TablaVendidos } from '@/features/reportes/TablaVendidos'
import { AGRUPAR, type FiltrosMargen, ORDENAR, type PaginaVendidos } from '@/features/reportes/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { Selector } from '@/shared/ui/campo'
import { EstadoError } from '@/shared/ui/estado-error'
import { Paginacion } from '@/shared/ui/paginacion'
import { TablaCargando } from '@/shared/ui/tabla'
import { useConsulta } from '@/shared/useConsulta'

interface Props {
  filtros: FiltrosMargen
  agrupar: keyof typeof AGRUPAR
  orden: keyof typeof ORDENAR
  pagina: number
  onCambio: (cambios: { agrupar?: keyof typeof AGRUPAR; orden?: keyof typeof ORDENAR; pagina?: number }) => void
}

/** Se pide aparte del margen: agrupar, ordenar o pasar de página no lo repite. */
export function MasVendidos({ filtros: { desde, hasta, marca, categoria }, agrupar, orden, pagina, onCambio }: Props) {
  const consultar = useCallback(
    () => masVendidos({ desde, hasta, marca, categoria, agrupar, orden, page: String(pagina) }),
    [desde, hasta, marca, categoria, agrupar, orden, pagina],
  )
  const { datos, error, cargando, recargar } = useConsulta<PaginaVendidos>(consultar)

  return (
    <section aria-labelledby="titulo-vendidos" aria-busy={cargando} className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="titulo-vendidos" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Lo más vendido
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:w-80">
          <Selector etiqueta="Agrupar por" value={agrupar} onChange={(e) => onCambio({ agrupar: e.target.value as keyof typeof AGRUPAR, pagina: 1 })}>
            {Object.entries(AGRUPAR).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </Selector>
          <Selector etiqueta="Ordenar por" value={orden} onChange={(e) => onCambio({ orden: e.target.value as keyof typeof ORDENAR, pagina: 1 })}>
            {Object.entries(ORDENAR).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </Selector>
        </div>
      </div>
      {error ? (
        <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
      ) : !datos ? (
        <TablaCargando etiqueta="Cargando lo más vendido" columnas={COLUMNAS(AGRUPAR[agrupar])} anchos={['w-40', 'w-10', 'w-20', 'w-20', 'w-20']} />
      ) : (
        <div className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
          <TablaVendidos primera={AGRUPAR[agrupar]} filas={datos.filas} />
          <Paginacion {...datos} irA={(destino) => onCambio({ pagina: destino })} />
        </div>
      )}
    </section>
  )
}
