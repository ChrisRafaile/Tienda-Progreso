import { Car, Package, PackagePlus } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { listarRepuestos } from '@/features/catalogo/api'
import { Buscador } from '@/shared/ui/buscador'
import { useAbrirBusqueda } from '@/features/catalogo/navegacion'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { Paginacion } from '@/shared/ui/paginacion'
import { RepuestosCargando, TablaRepuestos } from '@/features/catalogo/TablaRepuestos'
import { type FiltroAuto, type PaginaRepuestos, puedeEditar } from '@/features/catalogo/tipos'
import { useFiltros } from '@/features/catalogo/useFiltros'
import { describirAuto, hayAuto, SIN_AUTO } from '@/features/catalogo/vehiculo/filtroAuto'
import { FiltroVehiculo } from '@/features/catalogo/vehiculo/FiltroVehiculo'
import { mensajeDe } from '@/shared/api'
import { cn } from '@/shared/cn'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { FiltroBajas } from '@/shared/ui/filtro-bajas'
import { useConsulta } from '@/shared/useConsulta'

interface PropsVacio {
  q: string
  auto: FiltroAuto
  editor: boolean
  limpiar: () => void
  quitarAuto: () => void
}

function mensajeVacio(q: string, auto: FiltroAuto) {
  const vehiculo = describirAuto(auto)
  if (q) return `Nada coincide con «${q}»${vehiculo && ` para ${vehiculo}`}.`
  return vehiculo ? `Ningún repuesto registrado para ${vehiculo}.` : 'El catálogo está vacío.'
}

function Vacio({ q, auto, editor, limpiar, quitarAuto }: PropsVacio) {
  return (
    <EstadoVacio Icono={Package} mensaje={mensajeVacio(q, auto)}>
      {!q && !hayAuto(auto) && editor && <p className="text-sm text-muted-foreground">Crea el primero con «Nuevo repuesto».</p>}
      {hayAuto(auto) && (
        <Button variant="outline" onClick={quitarAuto}>
          Quitar vehículo
        </Button>
      )}
      {q && (
        <Button variant="outline" onClick={limpiar}>
          Limpiar búsqueda
        </Button>
      )}
    </EstadoVacio>
  )
}

/** El panel del vehículo sigue abierto mientras se elige, aunque aún no filtre nada. */
function usePanelVehiculo(auto: FiltroAuto, quitar: () => void) {
  const [abierto, setAbierto] = useState(() => hayAuto(auto))
  const visible = abierto || hayAuto(auto)

  function cerrar() {
    setAbierto(false)
    if (hayAuto(auto)) quitar()
  }

  return { visible, cerrar, alternar: () => (visible ? cerrar() : setAbierto(true)) }
}

export function PantallaCatalogo({ rol }: { rol: Rol }) {
  const { q, pagina, inactivos, auto, filtrar } = useFiltros()
  const consultar = useCallback(() => listarRepuestos({ q, pagina, inactivos, auto }), [q, pagina, inactivos, auto])
  const panel = usePanelVehiculo(auto, () => filtrar({ auto: SIN_AUTO }))
  const consulta = useConsulta<PaginaRepuestos>(consultar)
  const abrir = useAbrirBusqueda()
  const inicio = useRef<HTMLDivElement>(null)
  const editor = puedeEditar(rol)

  function irA(destino: number) {
    filtrar({ pagina: destino })
    inicio.current?.scrollIntoView?.()
  }

  return (
    <div ref={inicio} className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Catálogo</h1>
          <p className="text-sm text-muted-foreground">Búsqueda por nombre, SKU, código OEM o de barras.</p>
        </div>
        {editor && (
          <Link to="/catalogo/nuevo" className={buttonVariants()}>
            <PackagePlus aria-hidden className="size-4" />
            Nuevo repuesto
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Buscador etiqueta="Buscar repuesto" pista="Nombre, SKU o código" inicial={q} onCambio={(texto) => filtrar({ q: texto })} onEnviar={(texto) => void abrir(texto)} />
        <FiltroBajas marcado={inactivos} onCambio={(marcado) => filtrar({ inactivos: marcado })} />
        <Button variant="outline" aria-expanded={panel.visible} onClick={panel.alternar} className="shrink-0">
          <Car aria-hidden className="size-4" />
          Por vehículo
        </Button>
      </div>
      {panel.visible && <FiltroVehiculo auto={auto} onCambio={(cambios) => filtrar({ auto: cambios })} />}

      <Resultados {...consulta} q={q} auto={auto} editor={editor} limpiar={() => filtrar({ q: '' })} quitarAuto={panel.cerrar} irA={irA} />
    </div>
  )
}

type PropsResultados = ReturnType<typeof useConsulta<PaginaRepuestos>> & PropsVacio & { irA: (pagina: number) => void }

function Resultados({ datos, error, cargando, recargar, irA, ...vacio }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos || (cargando && datos.repuestos.length === 0)) return <RepuestosCargando />
  if (datos.repuestos.length === 0) return <Vacio {...vacio} />

  // Mientras llega la búsqueda nueva, la anterior queda atenuada.
  return (
    <div aria-busy={cargando} className={cn('flex flex-col gap-3 transition-opacity duration-150 motion-reduce:transition-none', cargando && 'opacity-60')}>
      <TablaRepuestos repuestos={datos.repuestos} />
      <Paginacion {...datos} irA={irA} />
    </div>
  )
}
