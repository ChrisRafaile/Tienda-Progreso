import { CircleCheck } from 'lucide-react'
import { useCallback } from 'react'
import { cantidad } from '@/features/catalogo/formato'
import { pedirFichaConteo } from '@/features/inventario/conteo/api'
import { FormularioConteo } from '@/features/inventario/conteo/FormularioConteo'
import type { FichaConteo } from '@/features/inventario/conteo/tipos'
import { mensajeDe } from '@/shared/api'
import { fechaHora } from '@/shared/fecha'
import { Button } from '@/shared/ui/button'
import { EstadoError } from '@/shared/ui/estado-error'
import { Seccion } from '@/shared/ui/seccion'
import { Skeleton } from '@/shared/ui/skeleton'
import { useConsulta } from '@/shared/useConsulta'

interface Props {
  id: number
  onContado: () => void
  onCerrar: () => void
}

function NoSeCuenta({ ficha: { conteo }, onCerrar }: { ficha: FichaConteo; onCerrar: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="flex items-start gap-2 text-sm text-foreground">
        <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
        <span>
          {conteo
            ? `Ya se contó: ${cantidad(conteo.cantidad)} · ${conteo.usuario}, ${fechaHora(conteo.fecha)}. Corregirlo es un ajuste de stock.`
            : 'Está dado de baja: reactívalo en el catálogo para contarlo.'}
        </span>
      </p>
      <Button variant="outline" autoFocus onClick={onCerrar}>
        Seguir contando
      </Button>
    </div>
  )
}

function Contenido({ ficha, onContado, onCerrar }: Omit<Props, 'id'> & { ficha: FichaConteo }) {
  const { nombre, sku, ubicacion, activo } = ficha.repuesto

  return (
    <>
      <div>
        <p className="font-semibold text-foreground">{nombre}</p>
        <p className="dato text-xs text-muted-foreground">{ubicacion ? `${sku} · Anaquel ${ubicacion}` : sku}</p>
      </div>
      {ficha.conteo || !activo ? (
        <NoSeCuenta ficha={ficha} onCerrar={onCerrar} />
      ) : (
        <FormularioConteo ficha={ficha} onContado={onContado} onCerrar={onCerrar} />
      )}
    </>
  )
}

/** El repuesto que se tiene en la mano. */
export function Elegido({ id, onContado, onCerrar }: Props) {
  const consultar = useCallback(() => pedirFichaConteo(id), [id])
  const { datos, error, recargar } = useConsulta(consultar)

  return (
    <Seccion titulo="Contar">
      <div className="flex flex-col gap-4 p-4">
        {error ? (
          <EstadoError mensaje={mensajeDe(error)} reintentar={recargar} />
        ) : datos ? (
          <Contenido ficha={datos} onContado={onContado} onCerrar={onCerrar} />
        ) : (
          <div aria-busy="true" aria-label="Cargando repuesto" className="flex flex-col gap-3">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-11" />
          </div>
        )}
      </div>
    </Seccion>
  )
}
