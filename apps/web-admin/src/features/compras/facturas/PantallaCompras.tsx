import { Plus, ReceiptText } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link } from 'react-router'
import { listarCompras } from '@/features/compras/facturas/api'
import { ComprasCargando, TablaCompras } from '@/features/compras/facturas/TablaCompras'
import type { PaginaCompras } from '@/features/compras/facturas/tipos'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Buscador } from '@/shared/ui/buscador'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { NativeSelect } from '@/shared/ui/native-select'
import { Paginacion } from '@/shared/ui/paginacion'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, type FiltrosBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

type Filtros = FiltrosBase & { estado: string }

const leer = (parametros: URLSearchParams): Filtros => ({ ...leerBase(parametros), estado: parametros.get('estado') ?? '' })

function escribir(filtros: Filtros) {
  const parametros = escribirBase(filtros)
  if (filtros.estado) parametros.set('estado', filtros.estado)

  return parametros
}

type PropsResultados = ReturnType<typeof useConsulta<PaginaCompras>> & {
  filtrado: boolean
  limpiar: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, cargando, recargar, filtrado, limpiar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos || (cargando && datos.compras.length === 0)) return <ComprasCargando />
  if (datos.compras.length === 0) {
    return (
      <EstadoVacio Icono={ReceiptText} mensaje={filtrado ? 'Ninguna compra coincide.' : 'Todavía no hay compras.'}>
        {filtrado ? (
          <Button variant="outline" onClick={limpiar}>
            Quitar filtros
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Registra la primera con «Nueva compra».</p>
        )}
      </EstadoVacio>
    )
  }

  // Mientras llega la búsqueda nueva, la anterior queda atenuada.
  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <TablaCompras compras={datos.compras} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}

export function PantallaCompras() {
  const { q, pagina, inactivos, estado, filtrar } = useFiltrosUrl(leer, escribir)
  const consultar = useCallback(
    () => listarCompras(escribir({ q, pagina, inactivos, estado }).toString()),
    [q, pagina, inactivos, estado],
  )
  const consulta = useConsulta<PaginaCompras>(consultar)
  const inicio = useRef<HTMLDivElement>(null)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Compras</h1>
          <p className="text-sm text-muted-foreground">Facturas y boletas de proveedores.</p>
        </div>
        <Link to="/compras/nueva" className={buttonVariants()}>
          <Plus aria-hidden className="size-4" />
          Nueva compra
        </Link>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Buscador
          etiqueta="Buscar compra"
          pista="Proveedor o número"
          inicial={q}
          onCambio={(texto) => filtrar({ q: texto })}
          onEnviar={(texto) => filtrar({ q: texto.trim() })}
        />
        <div className="sm:w-48">
          <NativeSelect aria-label="Estado" value={estado} onChange={(e) => filtrar({ estado: e.target.value })}>
            <option value="">Todas</option>
            <option value="borrador">Borradores</option>
            <option value="registrada">Registradas</option>
            <option value="anulada">Anuladas</option>
          </NativeSelect>
        </div>
      </div>
      <Resultados {...consulta} filtrado={Boolean(q || estado)} limpiar={() => filtrar({ q: '', estado: '' })} irA={irA} />
    </div>
  )
}
