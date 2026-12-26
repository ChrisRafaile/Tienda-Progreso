import { ChartColumn } from 'lucide-react'
import { useCallback } from 'react'
import { resumirVentas } from '@/features/reportes/api'
import { Cifras } from '@/features/reportes/Cifras'
import { DescargarCsv } from '@/features/reportes/DescargarCsv'
import { Marco } from '@/features/reportes/Marco'
import { PorDia } from '@/features/reportes/PorDia'
import { escribirRango, leerRango } from '@/features/reportes/rango'
import { RangoLargo } from '@/features/reportes/RangoLargo'
import { Reparto } from '@/features/reportes/Reparto'
import { masDeUnAnio, type Rango, type Resumen } from '@/features/reportes/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { fechaCorta } from '@/shared/fecha'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { RangoFechas, rangoAlReves } from '@/shared/ui/rango-fechas'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

const leer = (parametros: URLSearchParams) => ({ ...leerBase(parametros), ...leerRango(parametros) })
const escribir = (filtros: ReturnType<typeof leer>) => escribirRango(escribirBase(filtros), filtros)

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando reportes" className="flex flex-col gap-5">
      <Skeleton className="h-28 w-full rounded-lg" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-56 w-full rounded-lg" />
        <Skeleton className="h-56 w-full rounded-lg" />
      </div>
    </div>
  )
}

interface PropsContenido {
  rango: Rango
  pagina: number
  irA: (pagina: number) => void
  verEsteMes: (() => void) | undefined
}

function Contenido({ rango: { desde, hasta }, pagina, irA, verEsteMes }: PropsContenido) {
  const consultar = useCallback(() => resumirVentas({ desde, hasta }), [desde, hasta])
  const { datos, error, cargando, recargar } = useConsulta<Resumen>(consultar)

  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) return <Cargando />
  if (datos.periodo.ventas === 0 && Number(datos.periodo.devoluciones) === 0) {
    return (
      <EstadoVacio Icono={ChartColumn} mensaje="No hay ventas en ese periodo.">
        {verEsteMes && (
          <Button variant="outline" onClick={verEsteMes}>
            Ver este mes
          </Button>
        )}
      </EstadoVacio>
    )
  }

  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-5 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <Seccion titulo={`Del ${fechaCorta(datos.desde)} al ${fechaCorta(datos.hasta)}`}>
        <Cifras datos={datos.periodo} />
        <DescargarCsv rango={datos} cargando={cargando} />
      </Seccion>
      <Reparto resumen={datos} />
      <PorDia rango={{ desde, hasta }} pagina={pagina} irA={irA} />
    </div>
  )
}

export function PantallaReportes() {
  const { pagina, desde, hasta, filtrar } = useFiltrosUrl(leer, escribir)
  const rango = { desde, hasta: rangoAlReves({ desde, hasta }) ? '' : hasta }
  const verEsteMes = desde || hasta ? () => filtrar({ desde: '', hasta: '' }) : undefined

  return (
    <Marco rango={{ desde, hasta }} detalle="Ventas del periodo, sin las anuladas y menos lo devuelto en esos días. Sin fechas, lo que va del mes.">
      <form role="search" aria-label="Elegir periodo" onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <RangoFechas desde={desde} hasta={hasta} onCambio={filtrar} />
      </form>
      {masDeUnAnio(rango) ? (
        <RangoLargo verEsteMes={() => filtrar({ desde: '', hasta: '' })} />
      ) : (
        <Contenido rango={rango} pagina={pagina} irA={(destino) => filtrar({ pagina: destino })} verEsteMes={verEsteMes} />
      )}
    </Marco>
  )
}
