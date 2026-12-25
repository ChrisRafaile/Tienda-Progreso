import { History } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { listarVentas } from '@/features/venta/historial/api'
import { Filtros } from '@/features/venta/historial/Filtros'
import { TablaVentas, VentasCargando } from '@/features/venta/historial/TablaVentas'
import type { FiltrosVentas, PaginaVentas } from '@/features/venta/historial/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { rangoAlReves } from '@/shared/ui/rango-fechas'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

const SIN_FILTROS: FiltrosVentas = { desde: '', hasta: '', medio: '', vendedor: '', estado: '' }
const CAMPOS = Object.keys(SIN_FILTROS) as (keyof FiltrosVentas)[]

const leer = (parametros: URLSearchParams) => ({
  ...leerBase(parametros),
  ...(Object.fromEntries(CAMPOS.map((c) => [c, parametros.get(c) ?? ''])) as unknown as FiltrosVentas),
})

function escribir(filtros: ReturnType<typeof leer>) {
  const parametros = escribirBase(filtros)
  CAMPOS.forEach((c) => filtros[c] && parametros.set(c, filtros[c]))

  return parametros
}

type PropsResultados = ReturnType<typeof useConsulta<PaginaVentas>> & {
  vacio: string
  filtrado: boolean
  quitar: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, cargando, recargar, vacio, filtrado, quitar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos || (cargando && datos.ventas.length === 0)) return <VentasCargando />
  if (datos.total === 0) {
    return (
      <EstadoVacio Icono={History} mensaje={filtrado ? 'Ninguna venta coincide.' : vacio}>
        {filtrado && (
          <Button variant="outline" onClick={quitar}>
            Quitar filtros
          </Button>
        )}
      </EstadoVacio>
    )
  }

  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <TablaVentas ventas={datos.ventas} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}

export function PantallaHistorial({ esAdmin }: { esAdmin: boolean }) {
  const { pagina, desde, hasta, medio, vendedor, estado, filtrar } = useFiltrosUrl(leer, escribir)
  const filtros = { desde, hasta, medio, vendedor, estado }
  const hastaValido = rangoAlReves(filtros) ? '' : hasta
  const consultar = useCallback(
    () => listarVentas({ desde, hasta: hastaValido, medio, vendedor, estado }, pagina),
    [desde, hastaValido, medio, vendedor, estado, pagina],
  )
  const consulta = useConsulta<PaginaVentas>(consultar)
  const inicio = useRef<HTMLDivElement>(null)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Ventas</h1>
        <p className="text-sm text-muted-foreground">
          {esAdmin ? 'Las ventas del mostrador.' : 'Las de la caja abierta aparecen cuando se cierra.'}
        </p>
      </div>
      <Filtros filtros={filtros} onCambio={filtrar} />
      <Resultados
        {...consulta}
        vacio={esAdmin ? 'Todavía no hay ventas.' : 'Todavía no hay ventas de cajas cerradas.'}
        filtrado={CAMPOS.some((c) => filtros[c])}
        quitar={() => filtrar(SIN_FILTROS)}
        irA={irA}
      />
    </div>
  )
}
