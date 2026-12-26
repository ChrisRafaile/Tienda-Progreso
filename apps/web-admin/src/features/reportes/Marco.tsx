import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { escribirRango } from '@/features/reportes/rango'
import type { Rango } from '@/features/reportes/tipos'
import { cn } from '@/shared/cn'

const PESTANAS = [
  { ruta: '/reportes', texto: 'Ventas' },
  { ruta: '/reportes/margen', texto: 'Margen y productos' },
]

/** Título y paso entre los dos reportes, con las mismas fechas. */
export function Marco({ detalle, rango, children }: { detalle: string; rango: Rango; children: ReactNode }) {
  const { pathname } = useLocation()
  const fechas = escribirRango(new URLSearchParams(), rango).toString()

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Reportes</h1>
        <p className="text-sm text-muted-foreground">{detalle}</p>
        <nav aria-label="Reportes" className="mt-3 flex gap-1 border-b">
          {PESTANAS.map(({ ruta, texto }) => (
            <Link
              key={ruta}
              to={fechas ? `${ruta}?${fechas}` : ruta}
              aria-current={pathname === ruta ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none',
                pathname === ruta ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {texto}
            </Link>
          ))}
        </nav>
      </div>
      {children}
    </div>
  )
}
