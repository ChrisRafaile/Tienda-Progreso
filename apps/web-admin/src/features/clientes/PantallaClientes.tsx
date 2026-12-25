import { Contact, Plus } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link } from 'react-router'
import { listarClientes } from '@/features/clientes/api'
import { ClientesCargando, TablaClientes } from '@/features/clientes/TablaClientes'
import type { PaginaClientes } from '@/features/clientes/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Buscador } from '@/shared/ui/buscador'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

type PropsResultados = ReturnType<typeof useConsulta<PaginaClientes>> & {
  q: string
  editable: boolean
  limpiar: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, cargando, recargar, q, editable, limpiar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos || (cargando && datos.clientes.length === 0)) return <ClientesCargando />
  if (datos.clientes.length === 0) {
    return (
      <EstadoVacio Icono={Contact} mensaje={q ? `Nada coincide con «${q}».` : 'Todavía no hay clientes.'}>
        {q ? (
          <Button variant="outline" onClick={limpiar}>
            Limpiar búsqueda
          </Button>
        ) : (
          editable && <p className="text-sm text-muted-foreground">Registra el primero con «Nuevo cliente».</p>
        )}
      </EstadoVacio>
    )
  }

  // Mientras llega la búsqueda nueva, la anterior queda atenuada.
  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <TablaClientes clientes={datos.clientes} editable={editable} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}

export function PantallaClientes({ editable }: { editable: boolean }) {
  const { q, pagina, filtrar } = useFiltrosUrl(leerBase, escribirBase)
  const consultar = useCallback(() => listarClientes({ q, pagina, inactivos: false }), [q, pagina])
  const consulta = useConsulta<PaginaClientes>(consultar)
  const inicio = useRef<HTMLDivElement>(null)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Clientes</h1>
          <p className="text-sm text-muted-foreground">Búsqueda por DNI, RUC o nombre.</p>
        </div>
        {editable && (
          <Link to="/clientes/nuevo" className={buttonVariants()}>
            <Plus aria-hidden className="size-4" />
            Nuevo cliente
          </Link>
        )}
      </div>
      <Buscador
        etiqueta="Buscar cliente"
        pista="DNI, RUC o nombre"
        inicial={q}
        onCambio={(texto) => filtrar({ q: texto })}
        onEnviar={(texto) => filtrar({ q: texto.trim() })}
      />
      <Resultados {...consulta} q={q} editable={editable} limpiar={() => filtrar({ q: '' })} irA={irA} />
    </div>
  )
}
