import { useCallback } from 'react'
import { dinero } from '@/features/catalogo/formato'
import { ventasPorDia } from '@/features/reportes/api'
import { Barra, mayorDe } from '@/features/reportes/Barra'
import type { Dia, PaginaDias, Rango } from '@/features/reportes/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { fechaCorta } from '@/shared/fecha'
import { EstadoError } from '@/shared/ui/estado-error'
import { Paginacion } from '@/shared/ui/paginacion'
import { CELDA, FIJA, FILA, NUMERO, Tabla, TablaCargando } from '@/shared/ui/tabla'
import { useConsulta } from '@/shared/useConsulta'

const COLUMNAS = ['Día', 'Ventas', 'Vendido', 'Devuelto', 'Neto']
/** En la tarjeta del móvil no hay encabezado: cada cifra lleva su nombre. */
const ROTULO = 'text-xs text-muted-foreground sm:hidden'
const CIFRA = cn(CELDA, NUMERO, 'dato whitespace-nowrap max-sm:col-span-2 max-sm:flex max-sm:justify-between')

function Renglon({ dia, mayor }: { dia: Dia; mayor: number }) {
  return (
    <tr className={FILA}>
      <td className={cn(CELDA, FIJA, 'max-sm:col-start-1 max-sm:row-start-1')}>
        <span className="dato font-semibold whitespace-nowrap text-foreground">{fechaCorta(dia.fecha)}</span>
      </td>
      <td className={CIFRA}>
        <span className={ROTULO}>Ventas</span>
        {dia.ventas}
      </td>
      <td className={CIFRA}>
        <span className={ROTULO}>Vendido</span>
        {dinero(dia.total)}
      </td>
      <td className={CIFRA}>
        <span className={ROTULO}>Devuelto</span>
        {dinero(dia.devoluciones)}
      </td>
      <td className={cn(CELDA, NUMERO, 'max-sm:col-start-2 max-sm:row-start-1 md:w-2/5')}>
        <span className="flex items-center justify-end gap-3">
          <span className="hidden flex-1 md:block">
            <Barra monto={dia.neto} mayor={mayor} />
          </span>
          <span className="dato font-semibold md:min-w-24 whitespace-nowrap text-foreground">{dinero(dia.neto)}</span>
        </span>
      </td>
    </tr>
  )
}

/** Un renglón por día, también sin ventas. Se pide aparte: pasar de página no repite el resumen. */
export function PorDia({ rango: { desde, hasta }, pagina, irA }: { rango: Rango; pagina: number; irA: (pagina: number) => void }) {
  const consultar = useCallback(() => ventasPorDia({ desde, hasta }, pagina), [desde, hasta, pagina])
  const { datos, error, cargando, recargar } = useConsulta<PaginaDias>(consultar)
  const mayor = mayorDe(datos?.dias ?? [])

  return (
    <section aria-labelledby="titulo-por-dia" aria-busy={cargando} className="flex flex-col gap-3">
      <h2 id="titulo-por-dia" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Por día
      </h2>
      {error ? (
        <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
      ) : !datos ? (
        <TablaCargando etiqueta="Cargando días" columnas={COLUMNAS} anchos={['w-24', 'w-10', 'w-20', 'w-20', 'w-40']} />
      ) : (
        <div className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
          <Tabla columnas={COLUMNAS} cifrasDesde={1}>
            {datos.dias.map((dia) => (
              <Renglon key={dia.fecha} dia={dia} mayor={mayor} />
            ))}
          </Tabla>
          {datos.total > datos.por_pagina && <p className="text-xs text-muted-foreground">Las barras comparan los días de esta página.</p>}
          <Paginacion {...datos} irA={irA} />
        </div>
      )}
    </section>
  )
}
