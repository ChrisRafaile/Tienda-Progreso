import { Menu } from 'lucide-react'
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { BarraLateral } from '@/app/BarraLateral'
import { MarcaProgreso } from '@/app/MarcaProgreso'
import { useSesion } from '@/features/acceso/sesion'
import type { Usuario } from '@/features/acceso/tipos'

const CLAVE_SIDEBAR = 'progreso.sidebar'

const leerPlegado = () => {
  try {
    return localStorage.getItem(CLAVE_SIDEBAR) === 'plegado'
  } catch {
    return false
  }
}

const seccionActual = (pathname: string) =>
  pathname.startsWith('/catalogo') ? 'Catálogo' : pathname.startsWith('/usuarios') ? 'Usuarios' : 'Inicio'

function useDrawer(botonMenu: RefObject<HTMLButtonElement | null>, botonCerrar: RefObject<HTMLButtonElement | null>) {
  const [abierto, setAbierto] = useState(false)

  useEffect(() => {
    if (!abierto) return
    botonCerrar.current?.focus()
    const alTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false)
        botonMenu.current?.focus()
      }
    }
    window.addEventListener('keydown', alTeclar)
    return () => window.removeEventListener('keydown', alTeclar)
  }, [abierto, botonMenu, botonCerrar])

  const cerrar = () => {
    setAbierto(false)
    if (botonMenu.current && window.innerWidth < 640) botonMenu.current.focus()
  }

  return { abierto, abrir: () => setAbierto(true), cerrar }
}

function Cabecera({ titulo, abierto, botonMenu, onAbrir }: { titulo: string; abierto: boolean; botonMenu: RefObject<HTMLButtonElement | null>; onAbrir: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-surface px-3 sm:px-6">
      <button ref={botonMenu} type="button" aria-label="Abrir menú" aria-expanded={abierto} onClick={onAbrir} className="grid size-11 cursor-pointer place-items-center rounded-md text-foreground transition-colors duration-150 hover:bg-elevated motion-reduce:transition-none sm:hidden">
        <Menu aria-hidden className="size-5" />
      </button>
      <MarcaProgreso className="sm:hidden" />
      <div className="hidden items-center gap-2 text-sm sm:flex">
        <span className="text-muted-foreground">Mostrador</span>
        <span aria-hidden className="text-muted-foreground">/</span>
        <span className="font-semibold text-foreground">{titulo}</span>
      </div>
      <p className="dato ml-auto hidden text-xs text-muted-foreground md:block">Av. Los Héroes 413 · SJM</p>
    </header>
  )
}

export function Armazon({ usuario, children }: { usuario: Usuario; children: ReactNode }) {
  const { salir } = useSesion()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const [plegado, setPlegado] = useState<boolean>(leerPlegado)
  const botonMenu = useRef<HTMLButtonElement>(null)
  const botonCerrar = useRef<HTMLButtonElement>(null)
  const { abierto, abrir, cerrar } = useDrawer(botonMenu, botonCerrar)

  function alternarPlegado() {
    setPlegado((actual) => {
      const siguiente = !actual
      try { localStorage.setItem(CLAVE_SIDEBAR, siguiente ? 'plegado' : 'expandido') } catch { /* noop */ }
      return siguiente
    })
  }

  async function alSalir() {
    await salir()
    void navegar('/', { replace: true })
  }

  return (
    <div className="flex min-h-dvh bg-canvas">
      {abierto && <div aria-hidden onClick={cerrar} className="fixed inset-0 z-30 bg-canvas/75 transition-opacity duration-200 motion-reduce:transition-none sm:hidden" />}
      <BarraLateral usuario={usuario} abierto={abierto} plegado={plegado} botonCerrar={botonCerrar} onCerrar={cerrar} onAlternarPlegado={alternarPlegado} onSalir={() => void alSalir()} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Cabecera titulo={seccionActual(pathname)} abierto={abierto} botonMenu={botonMenu} onAbrir={abrir} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
