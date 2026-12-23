import { Navigate, Route, Routes } from 'react-router'
import { Armazon } from '@/app/Armazon'
import { PantallaInicio } from '@/app/PantallaInicio'
import { SelectorTema } from '@/app/SelectorTema'
import { PantallaIngreso } from '@/features/acceso/PantallaIngreso'
import { useSesion } from '@/features/acceso/sesion'
import { PantallaUsuarios } from '@/features/acceso/usuarios/PantallaUsuarios'
import { RutasCatalogo } from '@/features/catalogo/RutasCatalogo'
import { Skeleton } from '@/shared/ui/skeleton'
import { EstadoError } from '@/shared/ui/estado-error'

/** Lo que se ve mientras no hay sesión, con el selector de tema a mano. */
function SinSesion({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <div className="flex justify-end p-3">
        <SelectorTema />
      </div>
      {children}
    </div>
  )
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando tu sesión" className="flex min-h-dvh flex-col">
      <div className="flex items-center justify-between border-b bg-surface px-4 py-5">
        <Skeleton className="w-24" />
        <Skeleton className="w-40" />
      </div>
      <div className="flex flex-col gap-3 px-4 py-6 sm:pl-20 lg:pl-56">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="w-full max-w-md" />
      </div>
    </div>
  )
}

export function App() {
  const { estado, cargar } = useSesion()

  if (estado.tipo === 'cargando') return <Cargando />
  if (estado.tipo === 'anonimo') {
    return (
      <SinSesion>
        <PantallaIngreso aviso={estado.aviso} />
      </SinSesion>
    )
  }
  if (estado.tipo === 'sin-conexion') {
    return (
      <SinSesion>
        <main className="mx-auto max-w-sm px-4 py-10">
          <EstadoError mensaje={estado.mensaje} reintentar={() => void cargar()} />
        </main>
      </SinSesion>
    )
  }

  const { usuario } = estado
  return (
    <Armazon usuario={usuario}>
      <Routes>
        <Route index element={<PantallaInicio usuario={usuario} />} />
        <Route path="catalogo/*" element={<RutasCatalogo rol={usuario.rol} />} />
        {usuario.rol === 'admin' && <Route path="usuarios" element={<PantallaUsuarios />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Armazon>
  )
}
