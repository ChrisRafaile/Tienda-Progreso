import { House, LogOut, Package, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { SelectorTema } from '@/app/SelectorTema'
import { useSesion } from '@/features/acceso/sesion'
import { ROLES, type Rol, type Usuario } from '@/features/acceso/tipos'
import { cn } from '@/shared/cn'
import { Button } from '@/shared/ui/button'

/** Solo las secciones ya construidas. El permiso real lo exige la API. */
const SECCIONES: { ruta: string; etiqueta: string; Icono: typeof House; roles?: Rol[] }[] = [
  { ruta: '/', etiqueta: 'Inicio', Icono: House },
  { ruta: '/catalogo', etiqueta: 'Catálogo', Icono: Package },
  { ruta: '/usuarios', etiqueta: 'Usuarios', Icono: Users, roles: ['admin'] },
]

/** Barra inferior en móvil, lateral plegada en tableta y lateral completa en escritorio. */
function Navegacion({ rol }: { rol: Rol }) {
  return (
    <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-surface sm:static sm:w-16 sm:shrink-0 sm:flex-col sm:border-t-0 sm:border-r lg:w-52">
      {SECCIONES.filter((s) => !s.roles || s.roles.includes(rol)).map(({ ruta, etiqueta, Icono }) => (
        <NavLink
          key={ruta}
          to={ruta}
          end={ruta === '/'}
          title={etiqueta}
          className={({ isActive }) =>
            cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs sm:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-sm',
              isActive ? 'bg-accent font-semibold text-primary' : 'text-muted-foreground hover:bg-elevated',
            )
          }
        >
          <Icono aria-hidden className="size-5" />
          <span className="sm:sr-only lg:not-sr-only">{etiqueta}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export function Armazon({ usuario, children }: { usuario: Usuario; children: ReactNode }) {
  const { salir } = useSesion()
  const navegar = useNavigate()

  async function alSalir() {
    await salir()
    void navegar('/', { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b bg-surface px-4 py-2">
        <p className="mr-auto text-lg font-semibold">Progreso</p>
        <p className="text-sm max-sm:order-last max-sm:w-full">
          {usuario.nombre} <span className="text-muted-foreground">· {ROLES[usuario.rol]}</span>
        </p>
        <SelectorTema />
        <Button variant="outline" onClick={() => void alSalir()}>
          <LogOut aria-hidden className="size-4" />
          Salir
        </Button>
      </header>
      <div className="flex flex-1">
        <Navegacion rol={usuario.rol} />
        <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:pb-6">
          <div className="mx-auto max-w-4xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
