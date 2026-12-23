import { ClipboardList } from 'lucide-react'
import { useCallback } from 'react'
import { Link } from 'react-router'
import { listarIngresos } from '@/features/compras/api'
import { IngresosCargando, TablaIngresos } from '@/features/compras/ingresos/TablaIngresos'
import type { PaginaIngresos } from '@/features/compras/tipos'
import { mensajeDe } from '@/shared/api'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

type PropsResultados = ReturnType<typeof useConsulta<PaginaIngresos>> & { irA: (pagina: number) => void }

function Resultados({ datos, error, recargar, irA }: PropsResultados) {
  if (error) return <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
  if (!datos) return <IngresosCargando />
  if (datos.ingresos.length === 0) {
    return (
      <EstadoVacio Icono={ClipboardList} mensaje="No hay ingresos por regularizar.">
        <p className="text-sm text-muted-foreground">El ingreso rápido se hace desde la ficha del repuesto.</p>
        <Link to="/catalogo" className={buttonVariants({ variant: 'outline' })}>
          Ir al catálogo
        </Link>
      </EstadoVacio>
    )
  }

  return (
    <>
      <TablaIngresos ingresos={datos.ingresos} />
      <Paginacion {...datos} irA={irA} />
    </>
  )
}

export function PantallaIngresos() {
  const { pagina, filtrar } = useFiltrosUrl(leerBase, escribirBase)
  const consultar = useCallback(() => listarIngresos(pagina), [pagina])
  const consulta = useConsulta<PaginaIngresos>(consultar)

  return (
    <div className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Por regularizar</h1>
        <p className="text-sm text-muted-foreground">Mercadería que ya está en el stock y espera su factura de compra.</p>
      </div>
      <Resultados {...consulta} irA={(destino) => filtrar({ pagina: destino })} />
    </div>
  )
}
