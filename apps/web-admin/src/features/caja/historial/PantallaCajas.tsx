import { ArrowLeft, History } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link } from 'react-router'
import { listarCajas } from '@/features/caja/api'
import { CajasCargando, TablaCajas } from '@/features/caja/historial/TablaCajas'
import type { PaginaCajas } from '@/features/caja/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { rangoAlReves, RangoFechas } from '@/shared/ui/rango-fechas'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

const leer = (parametros: URLSearchParams) => ({
  ...leerBase(parametros),
  desde: parametros.get('desde') ?? '',
  hasta: parametros.get('hasta') ?? '',
})

function escribir(filtros: ReturnType<typeof leer>) {
  const parametros = escribirBase(filtros)
  if (filtros.desde) parametros.set('desde', filtros.desde)
  if (filtros.hasta) parametros.set('hasta', filtros.hasta)

  return parametros
}

type PropsResultados = ReturnType<typeof useConsulta<PaginaCajas>> & {
  filtrado: boolean
  quitar: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, cargando, recargar, filtrado, quitar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) return <CajasCargando />
  if (datos.total === 0) {
    return (
      <EstadoVacio Icono={History} mensaje={filtrado ? 'Ninguna caja en esas fechas.' : 'Todavía no hay cajas.'}>
        {filtrado ? (
          <Button variant="outline" onClick={quitar}>
            Quitar filtros
          </Button>
        ) : (
          <Link to="/caja" className={buttonVariants({ variant: 'outline' })}>
            Ir a la caja
          </Link>
        )}
      </EstadoVacio>
    )
  }

  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <TablaCajas cajas={datos.cajas} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}

export function PantallaCajas() {
  const { pagina, desde, hasta, filtrar } = useFiltrosUrl(leer, escribir)
  const hastaValido = rangoAlReves({ desde, hasta }) ? '' : hasta
  const consultar = useCallback(() => listarCajas(desde, hastaValido, pagina), [desde, hastaValido, pagina])
  const consulta = useConsulta<PaginaCajas>(consultar)
  const inicio = useRef<HTMLDivElement>(null)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5">
      <div className="flex flex-col items-start gap-2 border-b pb-4">
        <Link to="/caja" className={buttonVariants({ variant: 'ghost' })}>
          <ArrowLeft aria-hidden className="size-4" />
          Caja
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Historial de cajas</h1>
      </div>
      <form role="search" aria-label="Filtrar cajas" onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
        <RangoFechas desde={desde} hasta={hasta} onCambio={filtrar} />
      </form>
      <Resultados {...consulta} filtrado={Boolean(desde || hasta)} quitar={() => filtrar({ desde: '', hasta: '' })} irA={irA} />
    </div>
  )
}
