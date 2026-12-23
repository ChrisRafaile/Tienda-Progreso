import { Plus, Truck } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link } from 'react-router'
import { listarProveedores } from '@/features/compras/api'
import { ProveedoresCargando, TablaProveedores } from '@/features/compras/proveedores/TablaProveedores'
import type { PaginaProveedores } from '@/features/compras/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Buscador } from '@/shared/ui/buscador'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { FiltroBajas } from '@/shared/ui/filtro-bajas'
import { Paginacion } from '@/shared/ui/paginacion'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

type PropsResultados = ReturnType<typeof useConsulta<PaginaProveedores>> & {
  q: string
  limpiar: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, cargando, recargar, q, limpiar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos || (cargando && datos.proveedores.length === 0)) return <ProveedoresCargando />
  if (datos.proveedores.length === 0) {
    return (
      <EstadoVacio Icono={Truck} mensaje={q ? `Nada coincide con «${q}».` : 'Todavía no hay proveedores.'}>
        {q ? (
          <Button variant="outline" onClick={limpiar}>
            Limpiar búsqueda
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Crea el primero con «Nuevo proveedor».</p>
        )}
      </EstadoVacio>
    )
  }

  // Mientras llega la búsqueda nueva, la anterior queda atenuada.
  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <TablaProveedores proveedores={datos.proveedores} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}

export function PantallaProveedores() {
  const { q, pagina, inactivos, filtrar } = useFiltrosUrl(leerBase, escribirBase)
  const consultar = useCallback(() => listarProveedores({ q, pagina, inactivos }), [q, pagina, inactivos])
  const consulta = useConsulta<PaginaProveedores>(consultar)
  const inicio = useRef<HTMLDivElement>(null)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Proveedores</h1>
          <p className="text-sm text-muted-foreground">Búsqueda por RUC, razón social o nombre comercial.</p>
        </div>
        <Link to="/proveedores/nuevo" className={buttonVariants()}>
          <Plus aria-hidden className="size-4" />
          Nuevo proveedor
        </Link>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Buscador
          etiqueta="Buscar proveedor"
          pista="RUC o nombre"
          inicial={q}
          onCambio={(texto) => filtrar({ q: texto })}
          onEnviar={(texto) => filtrar({ q: texto.trim() })}
        />
        <FiltroBajas marcado={inactivos} onCambio={(marcado) => filtrar({ inactivos: marcado })} />
      </div>
      <Resultados {...consulta} q={q} limpiar={() => filtrar({ q: '' })} irA={irA} />
    </div>
  )
}
