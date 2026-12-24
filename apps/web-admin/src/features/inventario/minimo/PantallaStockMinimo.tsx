import { PackageCheck } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link } from 'react-router'
import { listarBajoMinimo } from '@/features/inventario/minimo/api'
import { FiltrosMinimo } from '@/features/inventario/minimo/FiltrosMinimo'
import { BajoMinimoCargando, TablaBajoMinimo } from '@/features/inventario/minimo/TablaBajoMinimo'
import { cuantosAgotados, type PaginaMinimo, porReponer } from '@/features/inventario/minimo/tipos'
import { useFiltrosMinimo } from '@/features/inventario/minimo/useFiltrosMinimo'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { useConsulta } from '@/shared/useConsulta'

type PropsResultados = ReturnType<typeof useConsulta<PaginaMinimo>> & {
  filtrado: boolean
  quitar: () => void
  irA: (pagina: number) => void
}

function Vacio({ filtrado, quitar }: { filtrado: boolean; quitar: () => void }) {
  if (filtrado) {
    return (
      <EstadoVacio Icono={PackageCheck} mensaje="Ningún repuesto con esos filtros.">
        <Button variant="outline" onClick={quitar}>
          Quitar filtros
        </Button>
      </EstadoVacio>
    )
  }

  return (
    <EstadoVacio Icono={PackageCheck} mensaje="Ningún repuesto está en su mínimo o por debajo.">
      <p className="text-sm text-muted-foreground">Solo avisan los repuestos que tienen un stock mínimo mayor que 0.</p>
      <Link to="/catalogo" className={buttonVariants({ variant: 'outline' })}>
        Ir al catálogo
      </Link>
    </EstadoVacio>
  )
}

function Resultados({ datos, error, cargando, recargar, filtrado, quitar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) return <BajoMinimoCargando />
  if (datos.total === 0) return <Vacio filtrado={filtrado} quitar={quitar} />

  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <p role="status" className="text-sm font-medium text-foreground">
        {porReponer(datos.total)}, {cuantosAgotados(datos.agotados)}
      </p>
      <TablaBajoMinimo repuestos={datos.repuestos} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}

export function PantallaStockMinimo() {
  const filtros = useFiltrosMinimo()
  const { q, categoria, anaquel, pagina, filtrar } = filtros
  const consultar = useCallback(() => listarBajoMinimo({ q, categoria, anaquel }, pagina), [q, categoria, anaquel, pagina])
  const consulta = useConsulta<PaginaMinimo>(consultar)
  const inicio = useRef<HTMLDivElement>(null)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Stock mínimo</h1>
        <p className="text-sm text-muted-foreground">Lo que hay que reponer. Primero lo agotado y lo más lejos de su mínimo.</p>
      </div>
      <FiltrosMinimo {...filtros} />
      <Resultados
        {...consulta}
        filtrado={Boolean(q || categoria || anaquel)}
        quitar={() => filtrar({ q: '', categoria: '', anaquel: '' })}
        irA={irA}
      />
    </div>
  )
}
