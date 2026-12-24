import { ClipboardCheck, TriangleAlert } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import { LectorRepuesto } from '@/features/catalogo/LectorRepuesto'
import { pedirAvance } from '@/features/inventario/conteo/api'
import { Elegido } from '@/features/inventario/conteo/Elegido'
import { Barra, Pendientes } from '@/features/inventario/conteo/Pendientes'
import { mensajeDe } from '@/shared/api'
import { buttonVariants } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

/** Una factura registrada después de contar sumaría otra vez lo que ya se contó. */
function Recordatorio() {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-foreground">
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
      <p>
        Antes de contar, registra primero las facturas de la mercadería que ya está en el anaquel: si se registran después,
        esas unidades entran dos veces.{' '}
        <Link to="/compras" className="font-semibold underline underline-offset-4">
          Ir a compras
        </Link>
      </p>
    </div>
  )
}

function useConteoInicial() {
  const [pagina, setPagina] = useState(1)
  const consultar = useCallback(() => pedirAvance(pagina), [pagina])
  const avance = useConsulta(consultar)
  const [elegido, setElegido] = useState<number>()
  const lector = useRef<HTMLDivElement>(null)

  function volverAlLector() {
    setElegido(undefined)
    lector.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus()
  }

  function contado() {
    volverAlLector()
    // La última de su página ya no está: se retrocede una.
    if (avance.datos?.pendientes.length === 1 && pagina > 1) setPagina(pagina - 1)
    else avance.recargar()
  }

  return { avance, elegido, setElegido, lector, volverAlLector, contado, setPagina }
}

export function PantallaConteo() {
  const { avance, elegido, setElegido, lector, volverAlLector, contado, setPagina } = useConteoInicial()
  const { datos, error, recargar } = avance

  return (
    <div className="flex flex-col gap-4">
      <div className="border-b pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Conteo inicial</h1>
        <p className="text-sm text-muted-foreground">Lee cada repuesto y escribe cuánto hay. Se cuenta una sola vez.</p>
      </div>
      <Recordatorio />
      {datos && <Barra {...datos} />}
      <div ref={lector}>
        <LectorRepuesto
          etiqueta="Buscar repuesto para contar"
          region="Contar repuesto"
          verbo="Contar"
          Icono={ClipboardCheck}
          soloUltima
          elegir={(r) => setElegido(r.id)}
          sinResultados={
            <Link to="/catalogo/nuevo" className={buttonVariants({ variant: 'outline' })}>
              Crear repuesto
            </Link>
          }
        />
      </div>
      {elegido !== undefined && <Elegido key={elegido} id={elegido} onContado={contado} onCerrar={volverAlLector} />}
      {error ? (
        <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
      ) : datos ? (
        <Pendientes avance={datos} elegir={setElegido} irA={setPagina} />
      ) : (
        <div aria-busy="true" aria-label="Cargando el avance del conteo" className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-11" />
          ))}
        </div>
      )}
    </div>
  )
}
