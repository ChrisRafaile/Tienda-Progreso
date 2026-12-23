import { ClipboardList } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { Link } from 'react-router'
import type { Rol } from '@/features/acceso/tipos'
import { listarIngresos } from '@/features/compras/api'
import { IngresosCargando, TablaIngresos } from '@/features/compras/ingresos/TablaIngresos'
import { type PaginaIngresos, puedeIngresar } from '@/features/compras/tipos'
import { mensajeDe } from '@/shared/api'
import { moverEntreResultados } from '@/shared/moverEntreResultados'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { EstadoVacio } from '@/shared/ui/estado-vacio'
import { Paginacion } from '@/shared/ui/paginacion'
import { useConsulta } from '@/shared/useConsulta'
import { escribirBase, leerBase, useFiltrosUrl } from '@/shared/useFiltrosUrl'

type PropsResultados = ReturnType<typeof useConsulta<PaginaIngresos>> & {
  puedeAnular: boolean
  onAnulado: () => void
  irA: (pagina: number) => void
}

function Resultados({ datos, error, recargar, puedeAnular, onAnulado, irA }: PropsResultados) {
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
      <TablaIngresos ingresos={datos.ingresos} puedeAnular={puedeAnular} onAnulado={onAnulado} onCancelar={recargar} />
      <Paginacion {...datos} irA={irA} />
    </>
  )
}

export function PantallaIngresos({ rol }: { rol: Rol }) {
  const { pagina, filtrar } = useFiltrosUrl(leerBase, escribirBase)
  const consultar = useCallback(() => listarIngresos(pagina), [pagina])
  const consulta = useConsulta<PaginaIngresos>(consultar)
  const titulo = useRef<HTMLHeadingElement>(null)

  function anulado() {
    // La fila desaparece: sin esto, el foco vuelve al inicio de la página.
    titulo.current?.focus()
    if (consulta.datos?.ingresos.length === 1 && pagina > 1) filtrar({ pagina: pagina - 1 })
    else consulta.recargar()
  }

  return (
    <div className="flex flex-col gap-5" onKeyDown={moverEntreResultados}>
      <div className="border-b pb-4">
        <h1 ref={titulo} tabIndex={-1} className="text-xl font-semibold tracking-tight text-foreground">
          Por regularizar
        </h1>
        <p className="text-sm text-muted-foreground">Mercadería que ya está en el stock y espera su factura de compra.</p>
      </div>
      <Resultados {...consulta} puedeAnular={puedeIngresar(rol)} onAnulado={anulado} irA={(destino) => filtrar({ pagina: destino })} />
    </div>
  )
}
