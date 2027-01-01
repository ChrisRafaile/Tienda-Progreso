import { Navigate, Route, Routes } from 'react-router'
import { Armazon } from '@/app/Armazon'
import { MarcaProgreso } from '@/app/MarcaProgreso'
import { PantallaInicio } from '@/app/PantallaInicio'
import { SelectorTema } from '@/app/SelectorTema'
import { PantallaIngreso } from '@/features/acceso/PantallaIngreso'
import { useSesion } from '@/features/acceso/sesion'
import { PantallaUsuarios } from '@/features/acceso/usuarios/PantallaUsuarios'
import { RutasCaja } from '@/features/caja/RutasCaja'
import { puedeCobrar } from '@/features/caja/tipos'
import { RutasClientes } from '@/features/clientes/RutasClientes'
import { puedeEditarClientes, puedeVerClientes } from '@/features/clientes/tipos'
import { RutasCatalogo } from '@/features/catalogo/RutasCatalogo'
import { RutasCompras } from '@/features/compras/facturas/RutasCompras'
import { PantallaIngresos } from '@/features/compras/ingresos/PantallaIngresos'
import { RutasProveedores } from '@/features/compras/proveedores/RutasProveedores'
import { puedeComprar } from '@/features/compras/tipos'
import { PantallaComprobantes } from '@/features/comprobantes/PantallaComprobantes'
import { puedeVerComprobantes } from '@/features/comprobantes/tipos'
import { PantallaConteo } from '@/features/inventario/conteo/PantallaConteo'
import { puedeContar } from '@/features/inventario/conteo/tipos'
import { PantallaStockMinimo } from '@/features/inventario/minimo/PantallaStockMinimo'
import { puedeVerMinimo } from '@/features/inventario/minimo/tipos'
import { RutaReportes } from '@/features/reportes/RutaReportes'
import { puedeVerReportes } from '@/features/reportes/tipos'
import { PantallaTienda } from '@/features/tienda/PantallaTienda'
import { RutasVentas } from '@/features/venta/historial/RutasVentas'
import { PantallaVenta } from '@/features/venta/PantallaVenta'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'

/** Lo que se ve mientras no hay sesión, con el selector de tema a mano. */
function SinSesion({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <div className="flex items-center justify-between border-b bg-surface px-4 py-2 sm:px-6">
        <MarcaProgreso compacta />
        <div className="w-36">
          <SelectorTema />
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 py-10">{children}</div>
      <p className="dato pb-5 text-center text-xs text-muted-foreground">Av. Los Héroes N° 413 · San Juan de Miraflores, Lima</p>
    </div>
  )
}

function Cargando() {
  return (
    <div aria-busy="true" aria-label="Cargando tu sesión" className="flex min-h-dvh bg-canvas">
      <div className="hidden w-[4.5rem] flex-col gap-4 border-r bg-surface p-3 sm:flex lg:w-60">
        <Skeleton className="h-8 w-full" />
        <div className="flex flex-col gap-2 pt-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center justify-between border-b bg-surface px-4 sm:px-6">
          <Skeleton className="w-28" />
          <Skeleton className="hidden w-40 md:block" />
        </div>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 sm:px-6">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-full max-w-md" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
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
        <main className="w-full max-w-sm">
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
        {puedeCobrar(usuario.rol) && <Route path="caja/*" element={<RutasCaja />} />}
        {puedeCobrar(usuario.rol) && <Route path="vender" element={<PantallaVenta esAdmin={usuario.rol === 'admin'} />} />}
        {puedeCobrar(usuario.rol) && <Route path="ventas/*" element={<RutasVentas esAdmin={usuario.rol === 'admin'} />} />}
        {puedeComprar(usuario.rol) && <Route path="compras/*" element={<RutasCompras rol={usuario.rol} />} />}
        {puedeComprar(usuario.rol) && <Route path="ingresos" element={<PantallaIngresos rol={usuario.rol} />} />}
        {puedeComprar(usuario.rol) && <Route path="proveedores/*" element={<RutasProveedores />} />}
        {puedeContar(usuario.rol) && <Route path="conteo" element={<PantallaConteo />} />}
        {puedeVerMinimo(usuario.rol) && <Route path="stock-minimo" element={<PantallaStockMinimo />} />}
        {puedeVerComprobantes(usuario.rol) && <Route path="comprobantes" element={<PantallaComprobantes esAdmin={usuario.rol === 'admin'} />} />}
        {puedeVerClientes(usuario.rol) && <Route path="clientes/*" element={<RutasClientes editable={puedeEditarClientes(usuario.rol)} />} />}
        {puedeVerReportes(usuario.rol) && <Route path="reportes/*" element={<RutaReportes />} />}
        {usuario.rol === 'admin' && <Route path="tienda" element={<PantallaTienda />} />}
        {usuario.rol === 'admin' && <Route path="usuarios" element={<PantallaUsuarios />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Armazon>
  )
}
