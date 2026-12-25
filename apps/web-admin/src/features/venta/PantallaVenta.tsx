import { ShoppingCart } from 'lucide-react'
import { Link } from 'react-router'
import { cajaActual } from '@/features/caja/api'
import { Mostrador } from '@/features/venta/Mostrador'
import { mensajeDe } from '@/shared/api'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

function Contenido({ hayCaja, esAdmin }: { hayCaja: boolean; esAdmin: boolean }) {
  if (hayCaja) return <Mostrador esAdmin={esAdmin} />

  return (
    <EstadoVacio Icono={ShoppingCart} mensaje="La caja está cerrada.">
      <Link to="/caja" className={buttonVariants()}>
        Ir a la caja
      </Link>
    </EstadoVacio>
  )
}

export function PantallaVenta({ esAdmin }: { esAdmin: boolean }) {
  const { datos, error, recargar } = useConsulta(cajaActual)

  return (
    <div className="flex flex-col gap-5">
      <div className="border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Vender</h1>
        <p className="text-sm text-muted-foreground">Boleta por defecto; factura solo con RUC.</p>
      </div>
      {error ? (
        <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
      ) : datos ? (
        <Contenido hayCaja={datos.caja !== null} esAdmin={esAdmin} />
      ) : (
        <div aria-busy="true" aria-label="Cargando el mostrador" className="flex flex-col gap-3">
          <Skeleton className="h-11" />
          <Skeleton className="h-48 rounded-lg" />
        </div>
      )}
    </div>
  )
}
