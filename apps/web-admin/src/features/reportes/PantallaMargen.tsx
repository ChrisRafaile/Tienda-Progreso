import { ChartColumn } from 'lucide-react'
import { type ReactNode, useCallback } from 'react'
import { resumirMargen } from '@/features/reportes/api'
import { CifrasMargen } from '@/features/reportes/CifrasMargen'
import { FiltrosProducto } from '@/features/reportes/FiltrosProducto'
import { Marco } from '@/features/reportes/Marco'
import { MasVendidos } from '@/features/reportes/MasVendidos'
import { escribirRango, leerRango } from '@/features/reportes/rango'
import { RangoLargo } from '@/features/reportes/RangoLargo'
import { AGRUPAR, type FiltrosMargen, type Margen, masDeUnAnio, ORDENAR } from '@/features/reportes/tipos'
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

/** Lo que venga en la dirección y no sea una opción, vale por la primera. */
const una = <T extends string>(opciones: Record<T, string>, valor: string | null, porDefecto: NoInfer<T>) =>
  valor && valor in opciones ? (valor as T) : porDefecto

const leer = (parametros: URLSearchParams) => ({
  ...leerBase(parametros),
  ...leerRango(parametros),
  marca: parametros.get('marca') ?? '',
  categoria: parametros.get('categoria') ?? '',
  agrupar: una(AGRUPAR, parametros.get('agrupar'), 'repuesto'),
  orden: una(ORDENAR, parametros.get('orden'), 'unidades'),
})

function escribir(filtros: ReturnType<typeof leer>) {
  const parametros = escribirRango(escribirBase(filtros), filtros)
  if (filtros.marca) parametros.set('marca', filtros.marca)
  if (filtros.categoria) parametros.set('categoria', filtros.categoria)
  if (filtros.agrupar !== 'repuesto') parametros.set('agrupar', filtros.agrupar)
  if (filtros.orden !== 'unidades') parametros.set('orden', filtros.orden)

  return parametros
}

const vacio = ({ venta, costo, sin_costo }: Margen) => [venta, costo, sin_costo].every((monto) => Number(monto) === 0)

/** El margen del periodo y, si hubo ventas, la lista debajo. */
function Contenido({ filtros: { desde, hasta, marca, categoria }, quitar, children }: { filtros: FiltrosMargen; quitar: () => void; children: ReactNode }) {
  const consultar = useCallback(() => resumirMargen({ desde, hasta, marca, categoria }), [desde, hasta, marca, categoria])
  const { datos, error, cargando, recargar } = useConsulta<Margen>(consultar)

  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) {
    return (
      <div aria-busy="true" aria-label="Cargando margen">
        <Skeleton className="h-36 w-full rounded-lg" />
      </div>
    )
  }
  if (vacio(datos)) {
    const filtrado = marca || categoria

    return (
      <EstadoVacio Icono={ChartColumn} mensaje={filtrado ? 'No hay ventas con esos filtros.' : 'No hay ventas en ese periodo.'}>
        {(filtrado || desde || hasta) && (
          <Button variant="outline" onClick={quitar}>
            {filtrado ? 'Quitar filtros' : 'Ver este mes'}
          </Button>
        )}
      </EstadoVacio>
    )
  }

  return (
    <>
      <div aria-busy={cargando} className={cn('transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
        <Seccion titulo={`Margen del ${fechaCorta(datos.desde)} al ${fechaCorta(datos.hasta)}`}>
          <CifrasMargen datos={datos} />
        </Seccion>
      </div>
      {children}
    </>
  )
}

export function PantallaMargen() {
  const { pagina, desde, hasta, marca, categoria, agrupar, orden, filtrar } = useFiltrosUrl(leer, escribir)
  const filtros = { desde, hasta: rangoAlReves({ desde, hasta }) ? '' : hasta, marca, categoria }
  const quitar = () => filtrar(marca || categoria ? { marca: '', categoria: '' } : { desde: '', hasta: '' })

  return (
    <Marco rango={{ desde, hasta }} detalle="Sin IGV y con el costo que tenía cada repuesto al venderse. Sin fechas, lo que va del mes.">
      <form role="search" aria-label="Filtrar el margen" onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <RangoFechas desde={desde} hasta={hasta} onCambio={filtrar} />
        <FiltrosProducto marca={marca} categoria={categoria} onCambio={filtrar} />
      </form>
      {masDeUnAnio(filtros) ? (
        <RangoLargo verEsteMes={() => filtrar({ desde: '', hasta: '' })} />
      ) : (
        <Contenido filtros={filtros} quitar={quitar}>
          <MasVendidos filtros={filtros} agrupar={agrupar} orden={orden} pagina={pagina} onCambio={filtrar} />
        </Contenido>
      )}
    </Marco>
  )
}
