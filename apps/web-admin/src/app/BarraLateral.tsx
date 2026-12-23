import { House, LogOut, Package, PanelLeftClose, PanelLeftOpen, Users, X } from 'lucide-react'
import type { RefObject } from 'react'
import { NavLink } from 'react-router'
import { MarcaProgreso } from '@/app/MarcaProgreso'
import { SelectorTema } from '@/app/SelectorTema'
import { ROLES, type Rol, type Usuario } from '@/features/acceso/tipos'
import { cn } from '@/shared/cn'
import { Button } from '@/shared/ui/button'

interface Seccion {
  ruta: string
  etiqueta: string
  Icono: typeof House
  grupo: 'Operación' | 'Administración'
  roles?: Rol[]
}

const SECCIONES: Seccion[] = [
  { ruta: '/', etiqueta: 'Inicio', Icono: House, grupo: 'Operación' },
  { ruta: '/catalogo', etiqueta: 'Catálogo', Icono: Package, grupo: 'Operación' },
  { ruta: '/usuarios', etiqueta: 'Usuarios', Icono: Users, grupo: 'Administración', roles: ['admin'] },
]

const inicialesDe = (nombre: string) =>
  nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('')

interface CabeceraProps {
  plegado: boolean
  botonCerrar: RefObject<HTMLButtonElement | null>
  onCerrar: () => void
  onAlternarPlegado: () => void
}

function CabeceraLateral({ plegado, botonCerrar, onCerrar, onAlternarPlegado }: CabeceraProps) {
  return (
    <>
      <div className={cn('flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 sm:max-lg:justify-center sm:max-lg:px-2', plegado && 'lg:justify-center lg:px-2')}>
        <MarcaProgreso compacta={plegado} className="sm:max-lg:hidden" />
        <MarcaProgreso compacta className="hidden sm:max-lg:flex" />
        <button ref={botonCerrar} type="button" aria-label="Cerrar menú" onClick={onCerrar} className="grid size-11 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-elevated hover:text-foreground motion-reduce:transition-none sm:hidden">
          <X aria-hidden className="size-5" />
        </button>
        {!plegado && (
          <button type="button" onClick={onAlternarPlegado} aria-label="Plegar menú lateral" title="Plegar menú lateral" className="hidden size-9 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-elevated hover:text-foreground motion-reduce:transition-none lg:grid">
            <PanelLeftClose aria-hidden className="size-4" />
          </button>
        )}
      </div>
      {plegado && (
        <div className="hidden justify-center border-b py-1.5 lg:flex">
          <button type="button" onClick={onAlternarPlegado} aria-label="Expandir menú lateral" title="Expandir menú lateral" className="grid size-9 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-elevated hover:text-foreground motion-reduce:transition-none">
            <PanelLeftOpen aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </>
  )
}

function Enlaces({ rol, plegado, onCerrar }: { rol: Rol; plegado: boolean; onCerrar: () => void }) {
  const visibles = SECCIONES.filter((s) => !s.roles || s.roles.includes(rol))
  const grupos = (['Operación', 'Administración'] as const).filter((g) => visibles.some((s) => s.grupo === g))

  return (
    <nav aria-label="Secciones" className="flex flex-1 flex-col gap-5 overflow-y-auto px-2.5 py-4">
      {grupos.map((grupo) => (
        <div key={grupo} className="flex flex-col gap-1">
          <p className={cn('px-2.5 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase sm:max-lg:sr-only', plegado && 'lg:sr-only')}>{grupo}</p>
          {visibles
            .filter((s) => s.grupo === grupo)
            .map(({ ruta, etiqueta, Icono }) => (
              <NavLink
                key={ruta}
                to={ruta}
                end={ruta === '/'}
                title={etiqueta}
                onClick={onCerrar}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150 motion-reduce:transition-none sm:max-lg:justify-center sm:max-lg:px-0',
                    plegado && 'lg:justify-center lg:px-0',
                    isActive
                      ? 'bg-accent font-semibold text-primary before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-r before:bg-primary'
                      : 'text-muted-foreground hover:bg-elevated hover:text-foreground',
                  )
                }
              >
                <Icono aria-hidden className="size-5 shrink-0" />
                <span className={cn('truncate sm:max-lg:sr-only', plegado && 'lg:sr-only')}>{etiqueta}</span>
              </NavLink>
            ))}
        </div>
      ))}
    </nav>
  )
}

function PieLateral({ usuario, plegado, onSalir }: { usuario: Usuario; plegado: boolean; onSalir: () => void }) {
  return (
    <div className={cn('mt-auto flex flex-col gap-3 border-t bg-canvas/40 p-3 sm:max-lg:items-center sm:max-lg:px-2', plegado && 'lg:items-center lg:px-2')}>
      <div className={cn('flex items-center gap-2.5 sm:max-lg:justify-center', plegado && 'lg:justify-center')} title={`${usuario.nombre} · ${ROLES[usuario.rol]}`}>
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-md border border-input bg-accent text-xs font-semibold text-primary">
          {inicialesDe(usuario.nombre)}
        </span>
        <div className={cn('min-w-0 flex-1 sm:max-lg:sr-only', plegado && 'lg:sr-only')}>
          <p className="truncate text-sm font-semibold text-foreground">{usuario.nombre}</p>
          <p className="truncate text-xs text-muted-foreground">{ROLES[usuario.rol]}</p>
        </div>
      </div>
      <SelectorTema compacto={plegado} enRiel />
      <Button variant="outline" onClick={onSalir} title="Salir" aria-label="Salir" className={cn('w-full justify-center bg-surface sm:max-lg:size-11 sm:max-lg:px-0', plegado && 'lg:size-11 lg:px-0')}>
        <LogOut aria-hidden className="size-4 shrink-0" />
        <span className={cn('sm:max-lg:sr-only', plegado && 'lg:sr-only')}>Salir</span>
      </Button>
    </div>
  )
}

interface Props extends CabeceraProps {
  usuario: Usuario
  abierto: boolean
  onSalir: () => void
}

export function BarraLateral({ usuario, abierto, plegado, botonCerrar, onCerrar, onAlternarPlegado, onSalir }: Props) {
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r bg-surface transition-[transform,width] duration-200 ease-out motion-reduce:transition-none',
        abierto ? 'translate-x-0 shadow-lg' : 'max-sm:invisible max-sm:-translate-x-full max-sm:transition-[transform,visibility]',
        'sm:sticky sm:top-0 sm:z-10 sm:h-dvh sm:w-[4.5rem] sm:shrink-0 sm:translate-x-0 sm:shadow-none',
        plegado ? 'lg:w-[4.5rem]' : 'lg:w-60',
      )}
    >
      <CabeceraLateral plegado={plegado} botonCerrar={botonCerrar} onCerrar={onCerrar} onAlternarPlegado={onAlternarPlegado} />
      <Enlaces rol={usuario.rol} plegado={plegado} onCerrar={onCerrar} />
      <PieLateral usuario={usuario} plegado={plegado} onSalir={onSalir} />
    </aside>
  )
}
