import { PackagePlus } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { listarRepuestos } from '@/features/catalogo/api'
import { Buscador } from '@/features/catalogo/Buscador'
import { moverEntreResultados, useAbrirBusqueda } from '@/features/catalogo/navegacion'
import { Paginacion } from '@/features/catalogo/Paginacion'
import { TablaCargando, TablaRepuestos } from '@/features/catalogo/TablaRepuestos'
import { type PaginaRepuestos, puedeEditar } from '@/features/catalogo/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { useConsulta } from '@/shared/useConsulta'

/** La búsqueda, la página y el filtro viven en la dirección: volver atrás los conserva. */
function useFiltros() {
  const [parametros, setParametros] = useSearchParams()
  const q = parametros.get('q') ?? ''
  const pagina = Number(parametros.get('pagina')) || 1
  const inactivos = parametros.has('inactivos')

  function filtrar(cambios: { q?: string; pagina?: number; inactivos?: boolean }) {
    const nuevo = { q, inactivos, pagina: 1, ...cambios }
    setParametros(
      { ...(nuevo.q && { q: nuevo.q }), ...(nuevo.pagina > 1 && { pagina: String(nuevo.pagina) }), ...(nuevo.inactivos && { inactivos: '1' }) },
      { replace: true },
    )
  }

  return { q, pagina, inactivos, filtrar }
}

function Vacio({ q, limpiar, editor }: { q: string; limpiar: () => void; editor: boolean }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground">{q ? `Nada coincide con «${q}».` : 'El catálogo está vacío.'}</p>
      {!q && editor && <p className="text-muted-foreground">Crea el primero con «Nuevo repuesto».</p>}
      {q && (
        <Button variant="outline" onClick={limpiar}>
          Limpiar búsqueda
        </Button>
      )}
    </div>
  )
}

export function PantallaCatalogo({ rol }: { rol: Rol }) {
  const { q, pagina, inactivos, filtrar } = useFiltros()
  const consultar = useCallback(() => listarRepuestos({ q, pagina, inactivos }), [q, pagina, inactivos])
  const consulta = useConsulta<PaginaRepuestos>(consultar)
  const abrir = useAbrirBusqueda()
  const inicio = useRef<HTMLDivElement>(null)
  const editor = puedeEditar(rol)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-4" onKeyDown={moverEntreResultados}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Catálogo</h1>
        {editor && (
          <Link to="/catalogo/nuevo" className={buttonVariants()}>
            <PackagePlus aria-hidden className="size-4" />
            Nuevo repuesto
          </Link>
        )}
      </div>
      <Buscador inicial={q} onCambio={(texto) => filtrar({ q: texto })} onEnviar={(texto) => void abrir(texto)} />
      <label className="flex min-h-11 items-center gap-2 self-start text-sm">
        <input type="checkbox" checked={inactivos} onChange={(e) => filtrar({ inactivos: e.target.checked })} className="size-5 accent-primary" />
        Incluir dados de baja
      </label>
      <Resultados {...consulta} q={q} editor={editor} limpiar={() => filtrar({ q: '' })} irA={irA} />
    </div>
  )
}

type PropsResultados = ReturnType<typeof useConsulta<PaginaRepuestos>> & {
  q: string
  editor: boolean
  limpiar: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, cargando, recargar, q, editor, limpiar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos || (cargando && datos.repuestos.length === 0)) return <TablaCargando />
  if (datos.repuestos.length === 0) return <Vacio q={q} limpiar={limpiar} editor={editor} />

  // Mientras llega la búsqueda nueva, la anterior queda atenuada.
  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3', cargando && 'opacity-60')}>
      <TablaRepuestos repuestos={datos.repuestos} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}
