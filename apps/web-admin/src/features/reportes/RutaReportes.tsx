import { lazy, Suspense } from 'react'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'

/** Tras publicar una versión nueva, el trozo anterior puede no estar: se ofrece recargar. */
const SinCargar = () => <EstadoError mensaje="No se pudo cargar Reportes. Revisa la conexión." reintentar={() => window.location.reload()} />

// Se descarga al entrar, no con el resto de la aplicación.
const Pantalla = lazy(() =>
  import('@/features/reportes/PantallaReportes').then(
    (modulo) => ({ default: modulo.PantallaReportes }),
    () => ({ default: SinCargar }),
  ),
)

export function RutaReportes() {
  return (
    <Suspense fallback={<Skeleton className="h-40 w-full rounded-lg" />}>
      <Pantalla />
    </Suspense>
  )
}
